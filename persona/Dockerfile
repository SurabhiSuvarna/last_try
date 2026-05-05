FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --only=production

COPY src/     ./src/
COPY config/  ./config/
COPY prompts/ ./prompts/
COPY scripts/ ./scripts/
# server.js lives at root
COPY server.js ./

# Default entrypoint — overridden per-service in docker-compose.yml
CMD ["node", "src/consumer/persona-synthesizer.js"]