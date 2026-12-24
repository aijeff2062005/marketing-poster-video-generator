FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HYPERFRAMES_BIN=hyperframes

WORKDIR /app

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
    && npx hyperframes browser ensure \
    && rm -rf /var/lib/apt/lists/* /root/.npm

COPY pyproject.toml README.md /app/
RUN mkdir -p /app/src && pip install ".[worker]" && rm -rf /app/src

COPY assets /app/assets
COPY src /app/src

RUN pip install --no-deps --no-build-isolation .

CMD ["sh", "-lc", "exec taskiq worker jobs.broker:broker jobs.tasks --workers ${TASKIQ_WORKERS:-1} --max-async-tasks ${TASKIQ_MAX_ASYNC_TASKS:-1} --max-prefetch ${TASKIQ_MAX_PREFETCH:-1} --max-tasks-per-child ${TASKIQ_MAX_TASKS_PER_CHILD:-10}"]
