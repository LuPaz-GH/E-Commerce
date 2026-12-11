# Imagen para publicar la tienda en cualquier hosting que acepte Docker (Railway, Render, Fly.io, un VPS...).
FROM node:24-slim
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

# Necesita un MySQL (variables DB_...) y Cloudinary para las fotos (ver .env.example).
# Sin Cloudinary, las fotos se guardan en /data/uploads: montá ahí un disco persistente.
ENV NODE_ENV=production DATA_DIR=/data PORT=3001
VOLUME /data
EXPOSE 3001
CMD ["node", "server/index.js"]
