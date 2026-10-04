# Reel Studio: Next.js app + agents + the reel pipeline (ffmpeg, whisper.cpp, HyperFrames/Chrome) in one container.
# Persistent state lives on a volume mounted at /data (users, projects, threads, jobs).

FROM node:22-bookworm AS whisper
RUN apt-get update && apt-get install -y --no-install-recommends cmake build-essential git ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 https://github.com/ggml-org/whisper.cpp /whisper \
 && cmake -S /whisper -B /whisper/build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF \
 && cmake --build /whisper/build -j --config Release --target whisper-cli \
 && curl -L -o /ggml-small.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin

FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg git ca-certificates fonts-liberation fonts-noto-color-emoji \
      libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
      libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2 libx11-xcb1 libxshmfence1 \
 && rm -rf /var/lib/apt/lists/*
COPY --from=whisper /whisper/build/bin/whisper-cli /usr/local/bin/whisper-cli
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY studio/package.json studio/package-lock.json studio/
RUN mkdir -p studio/public && cd studio && npm ci

COPY . .
COPY --from=whisper /ggml-small.bin library/models/ggml-small.bin
RUN npx --yes hyperframes@0.8.124 browser ensure
# NEXT_PUBLIC_* values are inlined into the browser bundle at build time; Railway passes service variables as build args.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
RUN cd studio && npm run postinstall && npm run build

ENV NODE_ENV=production DATA_DIR=/data PORT=3000
EXPOSE 3000
WORKDIR /app/studio
CMD ["npx", "next", "start", "-p", "3000"]
