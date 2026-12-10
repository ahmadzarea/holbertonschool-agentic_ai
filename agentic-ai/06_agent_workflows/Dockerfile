FROM node:22-alpine

WORKDIR /app

COPY package.json /app/package.json
COPY watcher.js /app/watcher.js
COPY tasks.json /app/tasks.json

CMD ["node", "watcher.js"]
