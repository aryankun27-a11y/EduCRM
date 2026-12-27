FROM node:24-slim

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source and build the production Vite SPA
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
ENV ENABLE_DEMO_SIMULATION=true
ENV CAMPUS_ENROLLMENT_CODE=CAMPUS-2027

EXPOSE 3001

CMD ["node", "--no-warnings", "server/index.js"]
