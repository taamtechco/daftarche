FROM node:22-slim

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY src ./src
RUN npm ci && npm run build && npm cache clean --force

COPY public ./public
COPY web ./web
RUN cd web && npm ci && npm run build

# Serve the Next.js static export from the Nest static directory.
RUN rm -rf public/* && cp -r web/out/* public/

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/healthz').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1));"

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]