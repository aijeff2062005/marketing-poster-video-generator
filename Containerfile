# syntax=docker/dockerfile:1.7
ARG PYTHON_VERSION=3.12
FROM python:${PYTHON_VERSION}-slim-bookworm AS deps
WORKDIR /app
COPY pyproject.toml ./
RUN pip install build uv
RUN uv pip install --system .[worker]

FROM deps AS build
COPY . .
RUN uv pip install --system .[worker]

FROM python:${PYTHON_VERSION}-slim-bookworm AS runtime
WORKDIR /app
COPY --from=build /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --from=build /usr/local/bin /usr/local/bin
COPY --from=build --chown=10001:10001 /app /app

RUN groupadd --gid 10001 app \
    && useradd --uid 10001 --gid 10001 --home-dir /app \
       --no-create-home --shell /usr/sbin/nologin app

USER 10001:10001

ENV UVICORN_HOST=0.0.0.0 \
    UVICORN_PORT=8111
CMD ["uvicorn", "src.api.app:app"]
