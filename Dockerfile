# Générateur de facture — image du serveur (Node 22, aucune dépendance à installer)
FROM node:22-alpine
WORKDIR /app
COPY package.json index.html sw.js manifest.webmanifest ./
COPY css ./css
COPY js ./js
COPY vendor ./vendor
COPY img ./img
COPY server ./server
# Les données (base SQLite) vivent dans /data : montez-y un volume persistant
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production PORT=8787 HOST=0.0.0.0 DATA_DIR=/data
VOLUME /data
EXPOSE 8787
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8787/api/health || exit 1
CMD ["npm", "start"]
