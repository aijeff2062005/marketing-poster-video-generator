import asyncio
import httpx

_client: httpx.AsyncClient | None = None
_client_loop: asyncio.AbstractEventLoop | None = None


def get_http_client() -> httpx.AsyncClient:
    """Return a shared pooled AsyncClient bound to the current event loop."""
    global _client, _client_loop
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        current_loop = None

    loop_changed = (
        _client_loop is not None
        and (_client_loop.is_closed() or (current_loop is not None and _client_loop is not current_loop))
    )
    if _client is None or _client.is_closed or loop_changed:
        _client = httpx.AsyncClient(
            limits=httpx.Limits(max_connections=40, max_keepalive_connections=20),
            follow_redirects=False,
        )
        _client_loop = current_loop
    return _client


async def close_http_client() -> None:
    """Gracefully close the shared AsyncClient on application shutdown."""
    global _client, _client_loop
    if _client is not None and not _client.is_closed:
        await _client.aclose()
    _client = None
    _client_loop = None
