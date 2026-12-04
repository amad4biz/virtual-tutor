import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'bullmq';
import dotenv from 'dotenv';
import ffmpeg from 'fluent-ffmpeg';
import IORedis from 'ioredis';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(__dirname, '.env') });

const QUEUE_NAME = 'explainer-video-queue';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || '';
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
const ELEVENLABS_MODEL_ID = 'eleven_turbo_v2_5';

const FLOW_CLIPS_DIR = process.env.FLOW_CLIPS_DIR
  ? path.resolve(rootDir, process.env.FLOW_CLIPS_DIR)
  : path.join(__dirname, 'assets', 'flow-clips');

const PUBLIC_VIDEOS_DIR = process.env.PUBLIC_VIDEOS_DIR
  ? path.resolve(rootDir, process.env.PUBLIC_VIDEOS_DIR)
  : path.resolve(rootDir, 'backend', 'public', 'videos');

const TMP_ROOT_DIR = path.join(__dirname, 'tmp');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'virtual_tutor_db',
  waitForConnections: true,
  connectionLimit: 5,
  timezone: 'Z',
});

const redisConnection = new IORedis(REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  retryStrategy(times) {
    return Math.min(times * 500, 10_000);
  },
});

let lastRedisWarnAt = 0;
redisConnection.on('error', (err) => {
  const now = Date.now();
  if (now - lastRedisWarnAt > 15_000) {
    lastRedisWarnAt = now;
    console.warn(`⚠️  [MediaWorker] Redis connection issue (${REDIS_URL}): ${err.message}`);
  }
});

/**
 * Probe exact media duration (seconds) using ffprobe.
 */
function probeDurationSeconds(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      const duration = Number(metadata?.format?.duration || 0);
      resolve(Number.isFinite(duration) ? duration : 0);
    });
  });
}

/**
 * Call ElevenLabs TTS API (eleven_turbo_v2_5) to synthesize Professor Owl's narration MP3.
 */
async function synthesizeNarration(text, outputMp3Path) {
  if (!ELEVENLABS_API_KEY || ELEVENLABS_API_KEY === 'your_elevenlabs_api_key') {
    throw new Error(
      'ELEVENLABS_API_KEY is not configured. Add your ElevenLabs API key to .env to synthesize narration.'
    );
  }

  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
    ELEVENLABS_VOICE_ID
  )}?output_format=mp3_44100_128`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: ELEVENLABS_MODEL_ID,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.78,
        style: 0.35,
        use_speaker_boost: true,
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`ElevenLabs TTS failed (${response.status}): ${errorBody.slice(0, 300)}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  await fs.writeFile(outputMp3Path, Buffer.from(arrayBuffer));
  return outputMp3Path;
}

/**
 * Resolve an 8-second Google Flow (@WhiteboardStyle & @TutorOwl) clip from FLOW_CLIPS_DIR.
 * If no pre-rendered clip file exists yet on disk, synthesize a clean 8-second 1280x720
 * whiteboard base clip so the FFmpeg tpad + concat pipeline remains fully runnable.
 */
async function resolveOrCreateFlowClip(clipKey, sceneIndex, workDir) {
  const safeKey = String(clipKey || 'owl_intro_whiteboard').replace(/[^a-zA-Z0-9_-]/g, '');
  const candidates = [
    path.join(FLOW_CLIPS_DIR, `${safeKey}.mp4`),
    path.join(FLOW_CLIPS_DIR, `scene_${sceneIndex + 1}.mp4`),
    path.join(FLOW_CLIPS_DIR, 'default_whiteboard_8s.mp4'),
  ];

  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Try next candidate
    }
  }

  // Generate an 8-second warm classroom whiteboard fallback clip
  const fallbackClipPath = path.join(workDir, `fallback_clip_${sceneIndex + 1}.mp4`);
  const palette = ['0xFFFBF2', '0xF0F9FF', '0xFEFCE8'];
  const bgColor = palette[sceneIndex % palette.length];

  await new Promise((resolve, reject) => {
    ffmpeg()
      .input(`color=c=${bgColor}:s=1280x720:r=30:d=8`)
      .inputFormat('lavfi')
      .outputOptions([
        '-c:v libx264',
        '-pix_fmt yuv420p',
        '-preset veryfast',
        '-t 8',
      ])
      .output(fallbackClipPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });

  return fallbackClipPath;
}

/**
 * Sync an 8-second Google Flow clip with its ElevenLabs narration track.
 * - Uses ffprobe to compare audioDuration vs. clipDuration.
 * - Applies tpad=stop_mode=clone:stop_duration=... freeze-frame extension when narration exceeds clip length.
 * - Normalizes resolution, fps, pixel format, and AAC stereo audio for seamless concatenation.
 */
async function syncSceneClipWithAudio({ clipPath, audioPath, outputSegmentPath }) {
  const [clipDuration, audioDuration] = await Promise.all([
    probeDurationSeconds(clipPath),
    probeDurationSeconds(audioPath),
  ]);

  const targetDuration = Math.max(audioDuration + 0.35, 2.0);
  const videoFilters = [
    'scale=1280:720:force_original_aspect_ratio=decrease',
    'pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#FFFBF2',
    'fps=30',
    'setsar=1',
  ];

  if (targetDuration > clipDuration) {
    const freezePadSeconds = Math.max(0.1, targetDuration - clipDuration);
    videoFilters.push(`tpad=stop_mode=clone:stop_duration=${freezePadSeconds.toFixed(3)}`);
  }

  await new Promise((resolve, reject) => {
    ffmpeg()
      .input(clipPath)
      .input(audioPath)
      .complexFilter([
        `[0:v]${videoFilters.join(',')}[vout]`,
        '[1:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.35[aout]',
      ])
      .outputOptions([
        '-map [vout]',
        '-map [aout]',
        '-c:v libx264',
        '-preset veryfast',
        '-crf 22',
        '-pix_fmt yuv420p',
        '-c:a aac',
        '-b:a 128k',
        '-ar 44100',
        '-ac 2',
        `-t ${targetDuration.toFixed(3)}`,
      ])
      .output(outputSegmentPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });

  return outputSegmentPath;
}

/**
 * Concatenate all synced scene MP4 segments into the final concept explainer MP4.
 */
async function concatSegments(segmentPaths, finalOutputPath, workDir) {
  const listPath = path.join(workDir, 'concat_list.txt');
  const lines = segmentPaths.map((seg) => {
    const normalized = seg.replace(/\\/g, '/').replace(/'/g, "'\\''");
    return `file '${normalized}'`;
  });
  await fs.writeFile(listPath, `${lines.join('\n')}\n`, 'utf8');

  await new Promise((resolve, reject) => {
    ffmpeg()
      .input(listPath)
      .inputOptions(['-f concat', '-safe 0'])
      .outputOptions([
        '-c:v libx264',
        '-preset veryfast',
        '-crf 22',
        '-pix_fmt yuv420p',
        '-c:a aac',
        '-b:a 128k',
        '-movflags +faststart',
      ])
      .output(finalOutputPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });

  return finalOutputPath;
}

/**
 * Main BullMQ job processor for explainer-video-queue.
 */
async function processExplainerJob(job) {
  const { conceptTag, title, storyboard = [] } = job.data;
  if (!conceptTag || !Array.isArray(storyboard) || storyboard.length === 0) {
    throw new Error('Invalid job payload: conceptTag and non-empty storyboard are required.');
  }

  console.log(`🎬 [MediaWorker] Starting explainer render for "${conceptTag}" (${storyboard.length} scenes)`);

  await pool.query(
    `UPDATE concept_library
     SET video_status = 'processing', last_error = NULL
     WHERE concept_tag = ?`,
    [conceptTag]
  );

  const workDir = path.join(TMP_ROOT_DIR, `${conceptTag}-${Date.now()}`);
  await fs.mkdir(workDir, { recursive: true });
  await fs.mkdir(PUBLIC_VIDEOS_DIR, { recursive: true });

  try {
    const syncedSegments = [];

    for (let idx = 0; idx < storyboard.length; idx++) {
      const scene = storyboard[idx];
      const narration = String(scene.narration || '').trim();
      if (!narration) continue;

      const audioPath = path.join(workDir, `scene_${idx + 1}.mp3`);
      const segmentPath = path.join(workDir, `segment_${idx + 1}.mp4`);

      console.log(`   🔊 Scene ${idx + 1}/${storyboard.length}: Synthesizing ElevenLabs narration (${scene.clipKey})...`);
      await synthesizeNarration(narration, audioPath);

      const baseClipPath = await resolveOrCreateFlowClip(scene.clipKey, idx, workDir);
      console.log(`   🎞️  Scene ${idx + 1}/${storyboard.length}: Syncing clip with ffprobe + tpad freeze-frame...`);
      await syncSceneClipWithAudio({
        clipPath: baseClipPath,
        audioPath,
        outputSegmentPath: segmentPath,
      });

      syncedSegments.push(segmentPath);
      await job.updateProgress(Math.round(((idx + 1) / (storyboard.length + 1)) * 100));
    }

    if (syncedSegments.length === 0) {
      throw new Error('Storyboard contained no narrated scenes to stitch.');
    }

    const finalFileName = `${conceptTag}.mp4`;
    const finalFilePath = path.join(PUBLIC_VIDEOS_DIR, finalFileName);
    const publicVideoUrl = `/videos/${finalFileName}`;

    console.log(`   🧩 Stitching ${syncedSegments.length} synced scenes -> ${finalFilePath}`);
    await concatSegments(syncedSegments, finalFilePath, workDir);

    const totalDuration = await probeDurationSeconds(finalFilePath);
    await pool.query(
      `UPDATE concept_library
       SET video_status = 'ready',
           video_url = ?,
           duration_seconds = ?,
           last_error = NULL
       WHERE concept_tag = ?`,
      [publicVideoUrl, Number(totalDuration.toFixed(2)), conceptTag]
    );

    await job.updateProgress(100);
    console.log(`✅ [MediaWorker] Finished "${title || conceptTag}" -> ${publicVideoUrl} (${totalDuration.toFixed(1)}s)`);

    return { conceptTag, videoUrl: publicVideoUrl, durationSeconds: totalDuration };
  } catch (err) {
    console.error(`❌ [MediaWorker] Failed job for "${conceptTag}":`, err.message);
    await pool.query(
      `UPDATE concept_library
       SET video_status = 'failed', last_error = ?
       WHERE concept_tag = ?`,
      [err.message.slice(0, 1000), conceptTag]
    ).catch(() => {});
    throw err;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

const worker = new Worker(QUEUE_NAME, processExplainerJob, {
  connection: redisConnection,
  concurrency: 2,
});

worker.on('ready', () => {
  console.log(`🦉 [MediaWorker] Listening on BullMQ queue "${QUEUE_NAME}"`);
  console.log(`📁 [MediaWorker] Flow clips dir: ${FLOW_CLIPS_DIR}`);
  console.log(`🎬 [MediaWorker] Output videos dir: ${PUBLIC_VIDEOS_DIR}`);
});

worker.on('failed', (job, err) => {
  console.error(`❌ [MediaWorker] Job ${job?.id} failed:`, err.message);
});

async function shutdown() {
  console.log('👋 [MediaWorker] Shutting down gracefully...');
  await worker.close();
  await redisConnection.quit().catch(() => {});
  await pool.end().catch(() => {});
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
