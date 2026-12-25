FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    ROOT_PATH=/mkt-media-generator

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml README.md /app/
RUN mkdir -p /app/src && pip install . && rm -rf /app/src

COPY assets /app/assets
COPY frontend /app/frontend
COPY src /app/src

RUN pip install --no-deps --no-build-isolation .

EXPOSE 8111

CMD ["uvicorn", "api.app:app", "--host", "0.0.0.0", "--port", "8111"]
