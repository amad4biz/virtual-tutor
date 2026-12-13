import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { checkDailyFeatureQuota, logAiUsage } from '../services/aiCache.js';
import { logAppError } from '../services/errorLogger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ttsCacheDir = process.env.TTS_CACHE_DIR
  ? path.resolve(process.env.TTS_CACHE_DIR)
  : path.resolve(__dirname, '..', 'public', 'tts-cache');

const ELEVENLABS_MODEL_ID = 'eleven_turbo_v2_5';
const MAX_TEXT_LENGTH = 1200;
const MAX_CONCURRENT_ELEVENLABS = Math.max(1, Number(process.env.ELEVENLABS_MAX_CONCURRENT || 2));

const router = express.Router();

/**
 * Lightweight FIFO concurrency limiter so rapid clicks & next-sentence prefetches
 * never trigger ElevenLabs `too_many_concurrent_requests` (HTTP 429).
 */
export function createConcurrencyLimiter(maxConcurrent = 2) {
  let active = 0;
  const queue = [];

  const next = () => {
    if (active >= maxConcurrent || queue.length === 0) return;
    const { fn, resolve, reject } = queue.shift();
    active += 1;
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active -= 1;
        next();
      });
  };

  return function runLimited(fn) {
    return new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      next();
    });
  };
}

/**
 * Expands written Islamic honorific abbreviations/symbols into natural spoken Arabic-English
 * phrases before English TTS synthesis so ElevenLabs pronounces them authentically instead of
 * reading "(AS)" as the English word "as" or "(RA)" as "rah".
 * Written text on screen stays compact; Arabic-language TTS (`languageCode === 'ar'`) is untouched.
 */
export function expandIslamicHonorificsForSpeech(text, languageCode = null) {
  const raw = String(text || '');
  if (!raw || languageCode === 'ar') return raw;

  return raw
    .replace(/(\S+)\s*ﷺ[’']s\b/g, "$1's, sallallahu alayhi wa sallam,")
    .replace(/ﷺ[’']s\b/g, 'sallallahu alayhi wa sallam')
    .replace(/ﷺ/g, ', sallallahu alayhi wa sallam,')
    .replace(/(\S+)\s*\(\s*A\.?\s*S\.?\s*\)[’']s\b/gi, "$1's, alayhis-salaam,")
    .replace(/\(\s*A\.?\s*S\.?\s*\)/gi, ', alayhis-salaam,')
    .replace(/(\S+)\s*\(\s*R\.?\s*A\.?\s*\)[’']s\b/gi, "$1's, radiyallahu anhu,")
    .replace(/\(\s*R\.?\s*A\.?\s*\)/gi, ', radiyallahu anhu,')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*([.?!;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^,\s*/, '')
    .replace(/,\s*$/, '')
    .trim();
}

/**
 * Determines whether an ElevenLabs HTTP error is transient and worth retrying once.
 * Never retries invalid API keys, validation errors, or monthly credit exhaustion.
 */
export function shouldRetryElevenLabsStatus(status, errBody = '') {
  const lower = String(errBody || '').toLowerCase();
  if (lower.includes('quota_exceeded') || lower.includes('character_limit')) {
    return false;
  }
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

const runElevenLabsSlot = createConcurrencyLimiter(MAX_CONCURRENT_ELEVENLABS);
const inFlightSynthesis = new Map();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeViaElevenLabs({ endpoint, apiKey, text, voiceSettings, languageCode = null }) {
  const maxAttempts = 2;
  let lastStatus = 502;
  let lastBody = '';

  const payload = {
    text,
    model_id: ELEVENLABS_MODEL_ID,
    voice_settings: voiceSettings,
    ...(languageCode ? { language_code: languageCode } : {}),
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const elevenRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify(payload),
      });

      if (elevenRes.ok) {
        return Buffer.from(await elevenRes.arrayBuffer());
      }

      lastStatus = elevenRes.status;
      lastBody = await elevenRes.text().catch(() => '');

      if (attempt < maxAttempts && shouldRetryElevenLabsStatus(lastStatus, lastBody)) {
        await sleep(700 * attempt);
        continue;
      }

      const err = new Error(`ElevenLabs TTS error (${lastStatus}): ${lastBody.slice(0, 240)}`);
      err.statusCode = lastStatus;
      err.elevenLabsBody = lastBody;
      throw err;
    } catch (err) {
      if (err?.statusCode) {
        throw err;
      }
      // Network/fetch transport failure -> retry once
      if (attempt < maxAttempts) {
        await sleep(700 * attempt);
        continue;
      }
      const netErr = new Error(`ElevenLabs network error: ${err?.message || 'fetch failed'}`);
      netErr.statusCode = 502;
      throw netErr;
    }
  }

  const err = new Error(`ElevenLabs TTS error (${lastStatus}): ${lastBody.slice(0, 240)}`);
  err.statusCode = lastStatus;
  throw err;
}

/**
 * POST /api/tts/speak
 * Synthesizes warm Tutor Balal speech via ElevenLabs (eleven_turbo_v2_5) with
 * SHA-256 disk caching, in-flight deduplication, concurrency throttling, and transient retry.
 */
router.post('/speak', async (req, res, next) => {
  try {
    const rawText = String(req.body.text || '').replace(/\s+/g, ' ').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'text is required.' });
    }

    const voiceStyle = req.body.style === 'teacher' ? 'teacher' : 'normal';
    const languageCode = req.body.language === 'ar' ? 'ar' : null;
    const expandedText = expandIslamicHonorificsForSpeech(rawText, languageCode);
    const text = expandedText.slice(0, MAX_TEXT_LENGTH);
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
      .update(
        `${voiceId}:${ELEVENLABS_MODEL_ID}:${voiceStyle}:${languageCode || 'en'}:${normalizedForKey}`
      )
      .digest('hex');
    const cachedFilePath = path.join(ttsCacheDir, `${cacheKey}.mp3`);

    // 1. Serve immediately from disk cache if previously generated
    try {
      const cachedBuffer = await fs.readFile(cachedFilePath);
      if (cachedBuffer.length > 0) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('X-TTS-Cache', 'HIT');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(cachedBuffer);
      }
    } catch {
      // Cache miss -> check in-flight dedupe or call ElevenLabs
    }

    // 2. Enforce daily per-family non-cached TTS cap (exempt Owner/Admin accounts for testing)
    const isStaff = req.parent?.role === 'owner' || req.parent?.role === 'admin';
    if (!isStaff && !inFlightSynthesis.has(cacheKey)) {
      const ttsQuota = await checkDailyFeatureQuota({
        parentId: req.parent?.id,
        feature: 'tts_speak',
        maxPerDay: Number(process.env.MAX_TTS_GENERATIONS_PER_DAY || 300),
      });
      if (!ttsQuota.allowed) {
        void logAppError({
          severity: 'warn',
          source: 'ai',
          statusCode: 429,
          method: 'POST',
          path: '/api/tts/speak',
          errorCode: 'TTS_DAILY_QUOTA',
          message: `Family #${req.parent?.id} reached daily TTS limit (${ttsQuota.limit}/day).`,
          parentId: req.parent?.id || null,
        });
        return res.status(429).json({
          error: 'Daily custom voice synthesis limit reached; using browser voice fallback.',
          code: 'TTS_DAILY_QUOTA',
        });
      }
    }

    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId
    )}?output_format=mp3_44100_128`;

    const voiceSettings =
      languageCode === 'ar'
        ? {
            stability: 0.78,
            similarity_boost: 0.8,
            style: 0.08,
            use_speaker_boost: true,
          }
        : voiceStyle === 'teacher'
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

    // 3. Deduplicate concurrent identical requests & throttle concurrency to ElevenLabs
    let synthesisPromise = inFlightSynthesis.get(cacheKey);
    const isInitiator = !synthesisPromise;
    if (isInitiator) {
      synthesisPromise = runElevenLabsSlot(async () => {
        const audioBuffer = await synthesizeViaElevenLabs({
          endpoint,
          apiKey,
          text,
          voiceSettings,
          languageCode,
        });
        try {
          await fs.writeFile(cachedFilePath, audioBuffer);
        } catch (writeErr) {
          void logAppError({
            severity: 'warn',
            source: 'ai',
            method: 'POST',
            path: '/api/tts/speak',
            errorCode: 'TTS_CACHE_WRITE_FAILED',
            message: `Failed writing TTS cache to ${ttsCacheDir}: ${writeErr?.message || writeErr}`,
          });
        }
        return audioBuffer;
      });
      inFlightSynthesis.set(cacheKey, synthesisPromise);
      synthesisPromise.finally(() => {
        if (inFlightSynthesis.get(cacheKey) === synthesisPromise) {
          inFlightSynthesis.delete(cacheKey);
        }
      });
    }

    let audioBuffer;
    try {
      audioBuffer = await synthesisPromise;
    } catch (ttsErr) {
      const status = ttsErr?.statusCode || 502;
      void logAppError({
        severity: status >= 500 || status === 401 ? 'error' : 'warn',
        source: 'ai',
        statusCode: status,
        method: 'POST',
        path: '/api/tts/speak',
        errorCode: status === 429 ? 'ELEVENLABS_429' : `ELEVENLABS_${status}`,
        message: ttsErr?.message || 'ElevenLabs synthesis failed',
        parentId: req.parent?.id || null,
      });
      return res.status(status).json({
        error: ttsErr?.message || 'ElevenLabs TTS synthesis failed.',
      });
    }

    if (isInitiator) {
      logAiUsage({
        feature: 'tts_speak',
        model: ELEVENLABS_MODEL_ID,
        usageMetadata: { promptTokenCount: text.length, candidatesTokenCount: 0, totalTokenCount: text.length },
        cacheHit: false,
        parentId: req.parent?.id || null,
      });
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Cache', isInitiator ? 'MISS' : 'COALESCED');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(audioBuffer);
  } catch (err) {
    return next(err);
  }
});

export default router;
