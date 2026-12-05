FROM docker.io/library/node:22.23.5-trixie-slim AS build

ARG VCS_REF=development
ENV VITE_APP_REVISION=$VCS_REF

RUN apt-get update \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Six test workers; the two-minute timeouts keep password-hashing/database tests reliable on small hosts and on emulated
# CPUs, where a multi-platform build runs the other architecture at the same time.
RUN npm run check:release \
  && npm test -- --maxWorkers=6 --testTimeout=120000 --hookTimeout=120000 \
  && npm run build \
  && npm prune --omit=dev --no-audit --no-fund

FROM docker.io/library/node:22.23.5-trixie-slim AS runtime

ARG TARGETARCH
ARG VERSION=dev
ARG VCS_REF=unknown
ARG BUILD_DATE=unknown

LABEL org.opencontainers.image.title="Torrentinel" \
      org.opencontainers.image.description="A private, self-hosted sentinel for torrent release changes" \
      org.opencontainers.image.url="https://github.com/ib0ndar/Torrentinel" \
      org.opencontainers.image.source="https://github.com/ib0ndar/Torrentinel" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.version="$VERSION" \
      org.opencontainers.image.revision="$VCS_REF" \
      org.opencontainers.image.created="$BUILD_DATE"

ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data \
    APP_DATA_DIR=/var/lib/torrentinel \
    POLL_INTERVAL_MINUTES=60 \
    BROWSER_HEADLESS=false \
    BROWSER_CHANNEL=auto

WORKDIR /app
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules

RUN apt-get update \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends ca-certificates curl tini xauth xvfb \
  && curl -fsSL --retry 3 "https://dl.google.com/linux/direct/google-chrome-stable_current_${TARGETARCH}.deb" -o /tmp/google-chrome.deb \
  && apt-get install -y --no-install-recommends /tmp/google-chrome.deb \
  && rm -f /tmp/google-chrome.deb \
  && rm -rf /var/lib/apt/lists/* \
  && rm -rf /usr/local/lib/node_modules /opt/yarn-* \
  && rm -f /usr/local/bin/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg \
  && mkdir -p /data /var/lib/torrentinel/browser-profiles \
  && chown -R node:node /data /var/lib/torrentinel

COPY --from=build /app/dist ./dist
USER node

VOLUME ["/var/lib/torrentinel", "/data"]
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/usr/bin/xvfb-run", "-a", "--server-args=-screen 0 1365x768x24 -nolisten tcp", "node", "dist/server/index.js"]
