from urllib.parse import urlsplit, urlunsplit

from fastapi import Request

from ..config import PUBLIC_APP_URL


def public_url(absolute_url: str) -> str:
    target_parts = urlsplit(absolute_url)
    if not PUBLIC_APP_URL:
        return urlunsplit(("", "", target_parts.path, target_parts.query, target_parts.fragment))
    public_parts = urlsplit(PUBLIC_APP_URL)
    return urlunsplit(
        (
            public_parts.scheme,
            public_parts.netloc,
            target_parts.path,
            target_parts.query,
            target_parts.fragment,
        )
    )


def route_url(request: Request, route_name: str, **params) -> str:
    return public_url(str(request.url_for(route_name, **params)))
