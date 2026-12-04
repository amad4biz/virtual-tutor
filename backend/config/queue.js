import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

export const EXPLAINER_QUEUE_NAME = 'explainer-video-queue';

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

export const redisConnection = new IORedis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
  retryStrategy(times) {
    // Back off gently so local dev stays quiet if Redis isn't running yet
    return Math.min(times * 500, 10_000);
  },
});

let lastRedisWarnAt = 0;
redisConnection.on('error', (err) => {
  const now = Date.now();
  if (now - lastRedisWarnAt > 15_000) {
    lastRedisWarnAt = now;
    console.warn(`⚠️  Redis connection issue (${redisUrl}): ${err.message}`);
  }
});

export const explainerVideoQueue = new Queue(EXPLAINER_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: 'exponential',
      delay: 3000,
    },
    removeOnComplete: 50,
    removeOnFail: 100,
  },
});

/**
 * Enqueue a concept explainer video generation job for the BullMQ media worker.
 */
export async function enqueueExplainerVideoJob({ conceptTag, title, gradeLevel, storyboard }) {
  const jobId = `explainer-${conceptTag}`;
  const existing = await explainerVideoQueue.getJob(jobId);

  if (existing) {
    const state = await existing.getState();
    if (state === 'waiting' || state === 'active' || state === 'delayed') {
      return existing;
    }
    await existing.remove();
  }

  return explainerVideoQueue.add(
    'render-explainer-video',
    {
      conceptTag,
      title,
      gradeLevel,
      storyboard,
    },
    { jobId }
  );
}
