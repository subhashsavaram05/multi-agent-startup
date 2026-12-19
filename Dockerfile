FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

# Copy workspace manifests first for better caching
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json

# Install workspace dependencies
RUN npm ci --no-audit --no-fund

# Install Playwright Chromium and required Linux system libraries
RUN npx playwright install --with-deps chromium

# Copy backend source and build
COPY backend ./backend
RUN npm run build:backend

EXPOSE 3001
CMD ["npm", "run", "start"]
