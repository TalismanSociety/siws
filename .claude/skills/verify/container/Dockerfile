# Built by `verify up` from a staged context: this folder, plus the workspace manifests under manifests/.
FROM node:24-trixie-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates chromium curl fonts-liberation rsync \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g agent-browser@0.45.1

WORKDIR /opt/verify
RUN npm install --no-audit --no-fund \
  esbuild@0.28.2 @scure/sr25519@2.5.0 @scure/base@2.2.0 @noble/curves@2.5.0 @noble/hashes@2.5.0
COPY keys.mjs wallet.mjs ./
RUN npx esbuild wallet.mjs --bundle --format=iife --outfile=wallet.js

ARG PNPM_VERSION
RUN npm install -g "pnpm@$PNPM_VERSION"

ARG HOST_UID HOST_GID
RUN mkdir /app /verify && chown "$HOST_UID:$HOST_GID" /app /verify
USER $HOST_UID:$HOST_GID
ENV HOME=/verify \
  CI=1 \
  HUSKY=0 \
  ASTRO_TELEMETRY_DISABLED=1 \
  WRANGLER_SEND_METRICS=false \
  pnpm_config_verify_deps_before_run=false \
  __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=docs.siws.xyz \
  AGENT_BROWSER_EXECUTABLE_PATH=/usr/bin/chromium \
  AGENT_BROWSER_ARGS=--no-sandbox,--disable-dev-shm-usage \
  AGENT_BROWSER_INIT_SCRIPTS=/opt/verify/wallet.js

WORKDIR /app
COPY --chown=$HOST_UID:$HOST_GID manifests/ ./
RUN pnpm install --frozen-lockfile && rm -rf /verify/.cache /verify/.local/share/pnpm

COPY apply-source.sh sync.sh doctor.sh consumer.sh /opt/verify/
CMD ["sleep", "infinity"]
