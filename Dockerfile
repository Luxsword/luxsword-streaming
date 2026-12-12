FROM node:22-bookworm-slim

WORKDIR /app
RUN npm install --global pnpm@10.4.1

COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile

COPY . .
# These are existing public site settings, not server credentials.
ENV VITE_APP_ID=kyBSwQUdMEvwMcVzppCALi \
    VITE_OAUTH_PORTAL_URL=https://manus.im \
    VITE_APP_TITLE="Luxsword Streaming" \
    VITE_ANALYTICS_ENDPOINT=https://manus-analytics.com \
    VITE_ANALYTICS_WEBSITE_ID=f34b5fff-2b98-4fad-b7f3-5e7f7245f333
RUN pnpm build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "dist/index.js"]
