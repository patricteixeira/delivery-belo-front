FROM node:24-bookworm-slim AS compilacao
WORKDIR /aplicacao
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_ORIGEM_API
ARG NEXT_PUBLIC_AMBIENTE=homologacao
ARG NEXT_PUBLIC_BASE_FOTOS=/cardapio
ENV NEXT_PUBLIC_ORIGEM_API=$NEXT_PUBLIC_ORIGEM_API \
    NEXT_PUBLIC_AMBIENTE=$NEXT_PUBLIC_AMBIENTE \
    NEXT_PUBLIC_BASE_FOTOS=$NEXT_PUBLIC_BASE_FOTOS
RUN test -n "$NEXT_PUBLIC_ORIGEM_API" && npm run build

FROM node:24-bookworm-slim AS execucao
WORKDIR /aplicacao
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=compilacao --chown=node:node /aplicacao/.next/standalone ./
COPY --from=compilacao --chown=node:node /aplicacao/.next/static ./.next/static
COPY --from=compilacao --chown=node:node /aplicacao/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
