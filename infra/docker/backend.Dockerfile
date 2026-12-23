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
COPY assets /app/assets
COPY src /app/src

RUN pip install . litellm

EXPOSE 8111

CMD ["uvicorn", "api.app:app", "--host", "0.0.0.0", "--port", "8111"]
