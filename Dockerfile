# ==============================================================================
# Tutor Balal Virtual Tutor — Backend API Dockerfile (Railway)
# Frontend Angular 19 SPA is hosted separately on Cloudflare Pages.
# ==============================================================================

FROM node:20-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY backend/package*.json ./backend/
RUN npm --prefix backend ci --omit=dev

COPY backend/ ./backend/

# Writable directories for temporary uploads & optional persistent volume mounts
RUN mkdir -p /app/backend/uploads /app/backend/public/tts-cache /app/backend/public/videos /app/backend/public/email-previews

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["sh", "-c", "node backend/database/initDb.js && exec node backend/server.js"]
