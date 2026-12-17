# A11y Görsel Denetçi · kendi sunucunuz için imaj (Coolify, Docker)
# Playwright imajı Chromium'u ve gerekli sistem kütüphanelerini içerir; sürüm server/package.json ile aynı olmalı.
FROM mcr.microsoft.com/playwright:v1.49.1-noble

ENV NODE_ENV=production \
    PORT=3000 \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force

COPY a11y-denetci.html ./
COPY scripts ./scripts
COPY public ./public
COPY server ./server
# Kaynak her zaman yeniden derlenir; public/index.html depoda eski kalsa bile imaj güncel olur
RUN node scripts/build.mjs
# Kullanıcı deposu: Docker birimi ilk bağlandığında bu klasörün sahipliğini alır
RUN mkdir -p /app/data && chown pwuser:pwuser /app/data

# Chromium'u root olmadan, sandbox açık çalıştırmak için imajdaki hazır kullanıcı
USER pwuser
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/server.mjs"]
