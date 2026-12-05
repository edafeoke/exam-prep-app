FROM node:24-bookworm-slim AS build-base
WORKDIR /workspace
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@10.25.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/validation/package.json packages/validation/package.json

FROM build-base AS api-build
RUN pnpm --filter @exam-prep/api... --filter exam-prep install --frozen-lockfile
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm shared:build && pnpm --filter @exam-prep/api build

FROM api-build AS api
ENV NODE_ENV=production
WORKDIR /workspace/apps/api
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]

FROM build-base AS admin-build
RUN pnpm --filter @exam-prep/admin... --filter exam-prep install --frozen-lockfile
COPY packages ./packages
COPY apps/admin ./apps/admin
RUN pnpm shared:build && pnpm --filter @exam-prep/admin build

FROM node:24-bookworm-slim AS admin
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /workspace
COPY --from=admin-build --chown=node:node /workspace/apps/admin/.next/standalone ./
COPY --from=admin-build --chown=node:node /workspace/apps/admin/.next/static ./apps/admin/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/admin/server.js"]
