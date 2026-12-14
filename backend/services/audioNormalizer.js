import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const MIN_RAW_AUDIO_BYTES = 256;
// 16 kHz mono 16-bit PCM = 32,000 bytes/sec; 44-byte WAV header + 0.15s = 4,844 bytes
const MIN_DECODED_WAV_BYTES = 44 + 4800;

/**
 * Inspects container magic bytes first (so Safari MP4 recordings mislabeled as audio/webm
 * are detected accurately), falling back to a sanitized base MIME type without codec params.
 */
export function detectAudioMimeType(audioBuffer, declaredMimeType = '') {
  if (Buffer.isBuffer(audioBuffer) && audioBuffer.length >= 12) {
    // WebM / Matroska EBML header: 1A 45 DF A3
    if (
      audioBuffer[0] === 0x1a &&
      audioBuffer[1] === 0x45 &&
      audioBuffer[2] === 0xdf &&
      audioBuffer[3] === 0xa3
    ) {
      return 'audio/webm';
    }

    // RIFF....WAVE
    if (
      audioBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      audioBuffer.subarray(8, 12).toString('ascii') === 'WAVE'
    ) {
      return 'audio/wav';
    }

    // OggS
    if (audioBuffer.subarray(0, 4).toString('ascii') === 'OggS') {
      return 'audio/ogg';
    }

    // ISO Base Media File Format (MP4 / M4A / QuickTime): ....ftyp
    if (audioBuffer.subarray(4, 8).toString('ascii') === 'ftyp') {
      return 'audio/mp4';
    }

    // fLaC
    if (audioBuffer.subarray(0, 4).toString('ascii') === 'fLaC') {
      return 'audio/flac';
    }

    // MP3: ID3v2 tag or MPEG audio frame sync
    if (
      audioBuffer.subarray(0, 3).toString('ascii') === 'ID3' ||
      (audioBuffer[0] === 0xff && (audioBuffer[1] & 0xe0) === 0xe0)
    ) {
      return 'audio/mp3';
    }
  }

  const base = String(declaredMimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  const aliasMap = {
    'audio/webm': 'audio/webm',
    'video/webm': 'audio/webm',
    'audio/mp4': 'audio/mp4',
    'video/mp4': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-m4a': 'audio/mp4',
    'audio/aac': 'audio/aac',
    'audio/ogg': 'audio/ogg',
    'application/ogg': 'audio/ogg',
    'audio/wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/x-wav': 'audio/wav',
    'audio/mpeg': 'audio/mp3',
    'audio/mp3': 'audio/mp3',
    'audio/flac': 'audio/flac',
  };

  return aliasMap[base] || 'audio/webm';
}

function extensionForMime(mimeType) {
  switch (mimeType) {
    case 'audio/mp4':
      return 'm4a';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/wav':
      return 'wav';
    case 'audio/mp3':
      return 'mp3';
    case 'audio/flac':
      return 'flac';
    case 'audio/aac':
      return 'aac';
    default:
      return 'webm';
  }
}

function createFriendlyAudioError(
  message = 'We could not hear that recording clearly. Tap the microphone, read aloud for a couple of seconds, and try again!'
) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function transcodeToWavWithFfmpeg(inputPath, outputPath, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const args = [
      '-nostdin',
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      inputPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-t',
      '180',
      '-c:a',
      'pcm_s16le',
      '-f',
      'wav',
      outputPath,
    ];

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(new Error('ffmpeg timed out normalizing audio'));
      }
    }, timeoutMs);

    child.stderr.on('data', (chunk) => {
      if (stderr.length < 2048) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code === 0) {
        resolve();
      } else {
        const err = new Error(stderr.trim() || `ffmpeg exited with code ${code}`);
        err.code = 'FFMPEG_DECODE_FAILED';
        reject(err);
      }
    });
  });
}

/**
 * Validates, detects magic-byte container format, and normalizes browser MediaRecorder audio
 * into clean 16 kHz mono WAV when ffmpeg is installed (fixing streaming WebM missing headers
 * and Safari MP4/WebM mismatches before calling Gemini inlineData).
 */
export async function prepareAudioForGemini(audioBuffer, declaredMimeType = '') {
  if (!Buffer.isBuffer(audioBuffer) || audioBuffer.length < MIN_RAW_AUDIO_BYTES) {
    throw createFriendlyAudioError(
      'That recording was too short or empty to hear. Tap the microphone, read aloud for a couple of seconds, and try again!'
    );
  }

  const detectedMimeType = detectAudioMimeType(audioBuffer, declaredMimeType);
  const id = crypto.randomBytes(8).toString('hex');
  const tmpDir = os.tmpdir();
  const inputPath = path.join(tmpDir, `tutor-audio-in-${id}.${extensionForMime(detectedMimeType)}`);
  const outputPath = path.join(tmpDir, `tutor-audio-out-${id}.wav`);

  try {
    await fs.writeFile(inputPath, audioBuffer);
    await transcodeToWavWithFfmpeg(inputPath, outputPath);
    const wavBuffer = await fs.readFile(outputPath);

    if (!wavBuffer || wavBuffer.length < MIN_DECODED_WAV_BYTES) {
      throw createFriendlyAudioError(
        'That recording was too short to hear. Tap the microphone, read aloud clearly for a couple of seconds, and try again!'
      );
    }

    return {
      buffer: wavBuffer,
      mimeType: 'audio/wav',
      transcoded: true,
    };
  } catch (err) {
    if (err?.statusCode === 400) {
      throw err;
    }
    // If ffmpeg is not installed locally (ENOENT), fall back to magic-byte-detected container
    if (err?.code === 'ENOENT') {
      return {
        buffer: audioBuffer,
        mimeType: detectedMimeType,
        transcoded: false,
      };
    }
    // If ffmpeg is installed and could not decode any valid audio frames, the upload is genuinely corrupted/empty
    if (err?.code === 'FFMPEG_DECODE_FAILED') {
      throw createFriendlyAudioError(
        'We could not process that audio clip (it may have been interrupted). Please tap the microphone and record again!'
      );
    }
    return {
      buffer: audioBuffer,
      mimeType: detectedMimeType,
      transcoded: false,
    };
  } finally {
    await Promise.all([
      fs.unlink(inputPath).catch(() => {}),
      fs.unlink(outputPath).catch(() => {}),
    ]);
  }
}

/**
 * Translates Gemini 400 INVALID_ARGUMENT media-ingestion errors into a clean 400 user-facing error
 * so corrupted/empty browser clips never bubble up as raw 500 JSON stack traces.
 */
export function normalizeGeminiAudioError(err) {
  const msg = String(err?.message || '');
  const isInvalidMedia =
    (err?.status === 400 || msg.includes('"code":400') || msg.includes('INVALID_ARGUMENT')) &&
    (msg.includes('Unable to process input') ||
      msg.includes('empty, corrupted, or malformed') ||
      msg.includes('unsupported MIME type'));

  if (isInvalidMedia) {
    return createFriendlyAudioError(
      'We could not hear that recording clearly. Please tap the microphone, read aloud for a couple of seconds, and try again!'
    );
  }
  return err;
}
