FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY items.json server.js ./
COPY public ./public
USER node
CMD ["node", "server.js"]
