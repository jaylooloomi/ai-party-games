FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package.json package-lock.json server.js ./
RUN npm ci --omit=dev --ignore-scripts
RUN mkdir -p /app/.room-state && chown node:node /app/.room-state
COPY --chown=node:node lib ./lib
COPY --chown=node:node party ./party
COPY --chown=node:node public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
