FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
# Files keep the permissions they had when copied, which may exclude the node user
RUN find . -path ./node_modules -prune -o -exec chmod a+rX {} +
USER node
CMD ["node","server.js"]
