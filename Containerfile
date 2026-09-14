# syntax=docker/dockerfile:1.7
ARG PYTHON_VERSION=3.12
FROM python:${PYTHON_VERSION}-slim-bookworm AS deps
WORKDIR /app
COPY pyproject.toml README.md ./
COPY src ./src
RUN pip install build uv
RUN uv pip install --system .[worker]

FROM deps AS build
COPY . .
RUN uv pip install --system .[worker]

FROM python:${PYTHON_VERSION}-slim-bookworm AS runtime
WORKDIR /app

ENV PUPPETEER_CACHE_DIR=/var/cache/puppeteer \
    HYPERFRAMES_BIN=hyperframes

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    ffmpeg \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcairo2 \
    libcups2 \
    libdrm2 \
    libgbm1 \
    libgl1 \
    libglib2.0-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    libatspi2.0-0 \
    gnupg \
    && mkdir -p /etc/apt/keyrings \
    && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
    && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends nodejs \
    && npm install -g hyperframes@0.7.36 extract-zip@2.0.1 \
    && mkdir -p /var/cache/puppeteer \
    && npx hyperframes browser ensure \
    && chmod -R 777 /var/cache/puppeteer \
    && rm -rf /var/lib/apt/lists/* /root/.npm

COPY --from=build /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --from=build /usr/local/bin /usr/local/bin
COPY --from=build --chown=10001:10001 /app /app

RUN groupadd --gid 10001 app \
    && useradd --uid 10001 --gid 10001 --home-dir /app \
       --no-create-home --shell /usr/sbin/nologin app

USER 10001:10001

ENV UVICORN_HOST=0.0.0.0 \
    UVICORN_PORT=8111 \
    ROOT_PATH=/mkt-media-generator
CMD ["uvicorn", "src.api.app:app"]
