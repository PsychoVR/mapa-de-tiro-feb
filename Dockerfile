FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 PROXY=1 PLAYWRIGHT_BROWSERS_PATH=/navegador
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts && npx playwright install --with-deps chromium
COPY . .
RUN mkdir -p cache && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "server.js"]
