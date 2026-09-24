"""PRACTICE version of the popular `requests` library.

This module runs entirely inside your browser. It does NOT use the internet.
It only knows the pretend API at https://api.practice.dev, which returns canned,
realistic JSON so you can practise real HTTP code safely. The function names and
Response object mirror the real `requests` library, so the code you write here is
the code you would write against a real API.
"""
import json as _json
from urllib.parse import urlparse, parse_qs

BASE = "https://api.practice.dev"
_calls = {}


class RequestException(Exception):
    pass


class ConnectionError(RequestException):  # noqa: A001 - mirrors requests
    pass


class Timeout(RequestException):
    pass


class HTTPError(RequestException):
    def __init__(self, message, response=None):
        super().__init__(message)
        self.response = response


class Response:
    def __init__(self, status_code, data=None, url="", headers=None, text=None):
        self.status_code = status_code
        self.url = url
        self.headers = {"Content-Type": "application/json"}
        self.headers.update(headers or {})
        self._data = data
        self.text = text if text is not None else ("" if data is None else _json.dumps(data))
        self.ok = 200 <= status_code < 400
        self.reason = _REASONS.get(status_code, "")

    def json(self):
        try:
            return _json.loads(self.text)
        except ValueError as e:
            raise ValueError(f"Response body is not valid JSON: {self.text[:60]!r}") from e

    def raise_for_status(self):
        if not self.ok:
            raise HTTPError(f"{self.status_code} {self.reason} for url: {self.url}", response=self)

    def __repr__(self):
        return f"<Response [{self.status_code}]>"


_REASONS = {200: "OK", 201: "Created", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found",
            429: "Too Many Requests", 500: "Internal Server Error", 503: "Service Unavailable"}

USERS = [
    {"id": 1, "name": "Ada Lovelace", "email": "ada@example.com", "city": "London", "active": True},
    {"id": 2, "name": "Alan Turing", "email": "alan@example.com", "city": "Manchester", "active": True},
    {"id": 3, "name": "Grace Hopper", "email": "grace@example.com", "city": "New York", "active": False},
    {"id": 4, "name": "Katherine Johnson", "email": "katherine@example.com", "city": "Hampton", "active": True},
]
POSTS = [
    {"id": 1, "userId": 1, "title": "Notes on the Analytical Engine", "likes": 42, "tags": ["math", "history"]},
    {"id": 2, "userId": 1, "title": "Poetical science", "likes": 17, "tags": ["ideas"]},
    {"id": 3, "userId": 2, "title": "Can machines think?", "likes": 99, "tags": ["ai", "philosophy"]},
    {"id": 4, "userId": 3, "title": "Debugging my first moth", "likes": 63, "tags": ["debugging", "history"]},
    {"id": 5, "userId": 4, "title": "Orbital math by hand", "likes": 51, "tags": ["math", "space"]},
]
WEATHER = {
    "london": {"city": "London", "temp_c": 14.5, "condition": "cloudy", "humidity": 81},
    "paris": {"city": "Paris", "temp_c": 18.0, "condition": "sunny", "humidity": 55},
    "tokyo": {"city": "Tokyo", "temp_c": 22.3, "condition": "rain", "humidity": 90},
    "nairobi": {"city": "Nairobi", "temp_c": 24.1, "condition": "sunny", "humidity": 40},
}
QUOTES = [
    {"id": 1, "text": "Simple is better than complex.", "author": "The Zen of Python"},
    {"id": 2, "text": "Errors should never pass silently.", "author": "The Zen of Python"},
    {"id": 3, "text": "Readability counts.", "author": "The Zen of Python"},
]


def _route(method, url, params, body):
    parsed = urlparse(url)
    if f"{parsed.scheme}://{parsed.netloc}" != BASE:
        raise ConnectionError(
            f"Practice sandbox: real internet access is disabled. Only {BASE} is available here "
            f"(you asked for {parsed.scheme}://{parsed.netloc})."
        )
    q = {k: v[0] for k, v in parse_qs(parsed.query).items()}
    q.update({k: str(v) for k, v in (params or {}).items()})
    parts = [p for p in parsed.path.split("/") if p]
    key = "/".join(parts)
    _calls[key] = _calls.get(key, 0) + 1
    n = _calls[key]
    if method == "POST":
        if parts == ["echo"]:
            return 201, {"received": body, "ok": True}, {}
        if parts == ["posts"]:
            if not isinstance(body, dict) or "title" not in body:
                return 400, {"error": "A post needs a 'title'."}, {}
            return 201, dict(body, id=len(POSTS) + 1), {}
        return 404, {"error": "Not found"}, {}
    if parts == ["users"]:
        users = USERS
        if "active" in q:
            want = q["active"].lower() == "true"
            users = [u for u in USERS if u["active"] == want]
        return 200, users, {}
    if len(parts) == 2 and parts[0] == "users":
        for u in USERS:
            if str(u["id"]) == parts[1]:
                return 200, u, {}
        return 404, {"error": f"No user with id {parts[1]}"}, {}
    if parts == ["posts"]:
        posts = POSTS
        if "userId" in q:
            posts = [p for p in POSTS if str(p["userId"]) == q["userId"]]
        if "tag" in q:
            posts = [p for p in posts if q["tag"] in p["tags"]]
        return 200, posts, {}
    if len(parts) == 2 and parts[0] == "posts":
        for p in POSTS:
            if str(p["id"]) == parts[1]:
                return 200, p, {}
        return 404, {"error": f"No post with id {parts[1]}"}, {}
    if parts == ["weather"]:
        city = q.get("city", "").strip().lower()
        if not city:
            return 400, {"error": "Missing required query parameter 'city'."}, {}
        if city not in WEATHER:
            return 404, {"error": f"No weather data for '{q.get('city')}'."}, {}
        return 200, WEATHER[city], {}
    if parts == ["quotes"]:
        return 200, QUOTES, {}
    if parts == ["flaky"]:
        # Fails twice with 503, then succeeds (per program run): practise retries.
        if n <= 2:
            return 503, {"error": "Service temporarily unavailable, try again."}, {}
        return 200, {"status": "ok", "attempt": n}, {}
    if parts == ["limited"]:
        if n <= 2:
            return 429, {"error": "Rate limit exceeded."}, {"Retry-After": "1"}
        return 200, {"status": "ok", "attempt": n}, {}
    return 404, {"error": f"No endpoint at /{key}"}, {}


def request(method, url, params=None, json=None, timeout=None, headers=None):  # noqa: A002
    method = method.upper()
    status, data, extra_headers = _route(method, url, params, json)
    full = url
    if params:
        from urllib.parse import urlencode
        full = url + ("&" if "?" in url else "?") + urlencode(params)
    return Response(status, data, url=full, headers=extra_headers)


def get(url, params=None, timeout=None, headers=None):
    return request("GET", url, params=params, timeout=timeout, headers=headers)


def post(url, json=None, timeout=None, headers=None):  # noqa: A002
    return request("POST", url, json=json, timeout=timeout, headers=headers)
