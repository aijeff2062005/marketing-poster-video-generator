FROM python:3.11.9-slim

COPY --from=ghcr.io/astral-sh/uv:0.9.3 /uv /uvx /bin/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    RUNTIME_DIR=/app/runtime

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev

COPY main.py select_box.py box.json ./
COPY data ./data

RUN mkdir -p /app/runtime

VOLUME ["/app/runtime"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request; p=os.getenv('PORT','8000'); urllib.request.urlopen('http://127.0.0.1:'+p+'/api/v1/health', timeout=3)"

CMD ["uv", "run", "python", "main.py"]
