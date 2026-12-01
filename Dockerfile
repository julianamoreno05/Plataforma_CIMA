# syntax=docker/dockerfile:1
# Node: misma versión que .nvmrc (22.12.0)

# ---------- Etapa 1: dependencias ----------
FROM node:22.12.0-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# postinstall copia el worker de MapLibre a public/
COPY scripts ./scripts
RUN mkdir -p public && npm ci

# ---------- Etapa 2: build ----------
FROM node:22.12.0-slim AS build
WORKDIR /app
ARG NEXT_PUBLIC_COMMIT_SHA=dev
ENV NEXT_PUBLIC_COMMIT_SHA=$NEXT_PUBLIC_COMMIT_SHA
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- Etapa 3: runner ----------
FROM node:22.12.0-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

# standalone incluye server.js, node_modules mínimos y src/server-data (capa restringida)
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
