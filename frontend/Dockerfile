# Multi-stage build producing the Next.js "standalone" output (see next.config.ts).
# Built and pushed by .github/workflows/cd.yml on every push to main.

FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# The API calls themselves read API_BASE_URL at runtime (see lib/config.ts), so
# it's passed to `docker run` as a normal -e/--env-file var. It is *also*
# wanted here at build time for one thing only: next.config.ts compiles the
# image optimizer's allow-list from its host, so uploaded covers/thumbnails
# from Django's MEDIA_URL only render when the build saw the same API host the
# container later runs against.
ARG API_BASE_URL
ENV API_BASE_URL=$API_BASE_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --chown=nextjs:nodejs --chmod=755 docker-entrypoint.sh ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# API_BASE_URL must be supplied at `docker run` time (see .env.example) — it
# has a localhost default in lib/config.ts, which is never correct in a
# container, so leaving it unset here is deliberate rather than an oversight.
# Enforced by docker-entrypoint.sh.
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
