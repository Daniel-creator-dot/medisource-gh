"""Short memory for read screens. Writes drop every cached copy in this process."""

from django.core.cache import cache

READ_SECONDS = 25


def generation() -> int:
    value = cache.get("read-gen")
    return 0 if value is None else int(value)


def bust() -> None:
    try:
        cache.incr("read-gen")
    except Exception:
        cache.set("read-gen", 1, None)


def cached_read(request, name: str, build):
    user_id = getattr(request.user, "pk", None) or "public"
    key = f"r{generation()}:{user_id}:{name}:{request.get_full_path()}"
    hit = cache.get(key)
    if hit is not None:
        return hit
    payload = build()
    cache.set(key, payload, READ_SECONDS)
    return payload
