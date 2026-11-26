# Stage 1: Build frontend and bundled backend
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies cleanly from lockfile
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source and compile Vite client + Express server bundle
COPY . .
RUN npm run build

# Stage 2: Minimal production runtime
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/app/data/db.sqlite

# Install production runtime dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled frontend assets and server bundle
COPY --from=builder /app/dist ./dist

# Prepare persistent SQLite storage directory and non-root ownership
RUN mkdir -p /app/data && chown -R node:node /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.cjs"]
