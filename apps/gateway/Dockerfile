FROM node:20-bookworm-slim

WORKDIR /usr/src/raya-specs-gateway

ENV NODE_ENV=production

COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

RUN npm install -g pm2

COPY dist ./dist
COPY pm2-config.json ./dist/pm2-config.json

EXPOSE 4000

CMD ["pm2-runtime", "start", "dist/pm2-config.json"]
