FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci
COPY packages/shared packages/shared
COPY frontend frontend
RUN npm run build -w @lims/shared && npm run build -w frontend
WORKDIR /app/frontend
ENV PORT=43123
ENV API_INTERNAL_URL=http://api:43110
EXPOSE 43123
CMD ["npx", "next", "start", "-p", "43123", "-H", "0.0.0.0"]
