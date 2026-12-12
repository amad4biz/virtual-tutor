import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { checkDailyFeatureQuota, logAiUsage } from '../services/aiCache.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ttsCacheDir = process.env.TTS_CACHE_DIR
  ? path.resolve(process.env.TTS_CACHE_DIR)
  : path.resolve(__dirname, '..', 'public', 'tts-cache');

const ELEVENLABS_MODEL_ID = 'eleven_turbo_v2_5';
const MAX_TEXT_LENGTH = 1200;

const router = express.Router();

/**
 * POST /api/tts/speak
 * Synthesizes warm Professor Owl speech via ElevenLabs (eleven_turbo_v2_5) with
 * SHA-256 disk caching so repeated words, hints, and stories cost zero extra credits.
 */
router.post('/speak', async (req, res, next) => {
  try {
    const rawText = String(req.body.text || '').replace(/\s+/g, ' ').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'text is required.' });
    }

    const text = rawText.slice(0, MAX_TEXT_LENGTH);
    const voiceStyle = req.body.style === 'teacher' ? 'teacher' : 'normal';
    const apiKey = process.env.ELEVENLABS_API_KEY || '';
    const voiceId = process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';

    if (!apiKey || apiKey === 'your_elevenlabs_api_key') {
      return res.status(503).json({
        error: 'ELEVENLABS_API_KEY is not configured in .env.',
      });
    }

    await fs.mkdir(ttsCacheDir, { recursive: true });
    const normalizedForKey = text.toLowerCase().replace(/\s+/g, ' ').trim();
    const cacheKey = crypto
      .createHash('sha256')
      .update(`${voiceId}:${ELEVENLABS_MODEL_ID}:${voiceStyle}:${normalizedForKey}`)
      .digest('hex');
    const cachedFilePath = path.join(ttsCacheDir, `${cacheKey}.mp3`);

    // Serve immediately from disk cache if previously generated
    try {
      const cachedBuffer = await fs.readFile(cachedFilePath);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-TTS-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(cachedBuffer);
    } catch {
      // Cache miss -> enforce daily per-family non-cached TTS cap before calling ElevenLabs
    }

    const ttsQuota = await checkDailyFeatureQuota({
      parentId: req.parent?.id,
      feature: 'tts_speak',
      maxPerDay: Number(process.env.MAX_TTS_GENERATIONS_PER_DAY || 120),
    });
    if (!ttsQuota.allowed) {
      return res.status(429).json({
        error: 'Daily custom voice synthesis limit reached; using browser voice fallback.',
      });
    }

    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId
    )}?output_format=mp3_44100_128`;

    const voiceSettings =
      voiceStyle === 'teacher'
        ? {
            stability: 0.72,
            similarity_boost: 0.78,
            style: 0.16,
            use_speaker_boost: true,
          }
        : {
            stability: 0.58,
            similarity_boost: 0.78,
            style: 0.25,
            use_speaker_boost: true,
          };

    const elevenRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: ELEVENLABS_MODEL_ID,
        voice_settings: voiceSettings,
      }),
    });

    if (!elevenRes.ok) {
      const errBody = await elevenRes.text().catch(() => '');
      return res.status(elevenRes.status).json({
        error: `ElevenLabs TTS error (${elevenRes.status}): ${errBody.slice(0, 240)}`,
      });
    }

    const audioBuffer = Buffer.from(await elevenRes.arrayBuffer());
    await fs.writeFile(cachedFilePath, audioBuffer).catch(() => {});
    logAiUsage({
      feature: 'tts_speak',
      model: ELEVENLABS_MODEL_ID,
      usageMetadata: { promptTokenCount: text.length, candidatesTokenCount: 0, totalTokenCount: text.length },
      cacheHit: false,
      parentId: req.parent?.id || null,
    });

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(audioBuffer);
  } catch (err) {
    return next(err);
  }
});

export default router;
