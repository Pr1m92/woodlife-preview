FROM node:24-alpine
WORKDIR /app
COPY server.mjs studio*.mjs studio.js desk.js index.html desk.html studio.css desk.css ./
COPY assets/woodlife/ assets/woodlife/
RUN mkdir -p /data && chown node:node /data
USER node
ENV WOODLIFE_DATA_DIR=/data
CMD ["node", "server.mjs"]
