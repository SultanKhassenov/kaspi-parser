FROM node:20-bullseye-slim

WORKDIR /app

# System deps + system Chromium for Puppeteer
RUN apt-get update \
	&& apt-get install -y \
	chromium \
	libglib2.0-0 \
	libnss3 \
	libx11-6 \
	libx11-xcb1 \
	libxcomposite1 \
	libxdamage1 \
	libxext6 \
	libxfixes3 \
	libxrandr2 \
	libxrender1 \
	libxshmfence1 \
	libxkbcommon0 \
	libxkbfile1 \
	libgtk-3-0 \
	libasound2 \
	libatk1.0-0 \
	libatk-bridge2.0-0 \
	libcups2 \
	libdrm2 \
	libgbm1 \
	libpango-1.0-0 \
	libpangocairo-1.0-0 \
	libxss1 \
	libxinerama1 \
	libxcursor1 \
	libxi6 \
	libgdk-pixbuf-2.0-0 \
	fonts-liberation \
	ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

# Avoid Chromium download during npm install; use system Chromium
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Backend dependencies
COPY package*.json ./
RUN npm install --production

# Frontend setup
COPY frontend/package*.json ./frontend/
WORKDIR /app/frontend
RUN npm install
COPY frontend ./
RUN npm run build

# Copy backend
WORKDIR /app
COPY backend ./backend

ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "backend/index.js"]
