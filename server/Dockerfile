# Backend Bayyinah untuk Railway. Dibangun dari root repo (railway.json),
# karena server mengimpor src/lib/data.js milik frontend.
FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
COPY package.json ./
RUN npm --prefix server ci --omit=dev && npm cache clean --force

COPY src/lib/data.js ./src/lib/data.js
COPY server/src ./server/src

# DB SQLite dan file bukti disimpan di volume Railway yang dipasang di /data
ENV DB_PATH=/data/bayyinah.db \
    UPLOAD_DIR=/data/uploads

WORKDIR /app/server
CMD ["node", "--disable-warning=ExperimentalWarning", "src/index.js"]
