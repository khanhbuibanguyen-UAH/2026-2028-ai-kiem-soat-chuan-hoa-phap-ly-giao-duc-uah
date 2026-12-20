# KGX – Quản lý dự án, kiểm soát liên ngành
FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 DATA_DIR=/app/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --omit=optional --no-audit --no-fund && npm cache clean --force
COPY server ./server
COPY public ./public
COPY docker-entrypoint.sh /usr/local/bin/kgx-entrypoint
RUN chmod 755 /usr/local/bin/kgx-entrypoint && mkdir -p /app/data && chown node:node /app/data
EXPOSE 3000
VOLUME ["/app/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/public/info').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["kgx-entrypoint"]
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
