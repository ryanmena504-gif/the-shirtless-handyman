import lockin_client as lock


class _Resp:
    def __init__(self, status=200, payload=None):
        self.status_code = status
        self.content = b"{}" if payload is not None else b"{}"
        self._payload = payload or {"dry_run": True, "status": "dry run: nothing sent or written"}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError("http error")

    def json(self):
        return self._payload


class _Client:
    def __init__(self):
        self.calls = []

    def post(self, url, json=None, headers=None):
        self.calls.append((url, json, headers))
        return _Resp()

    def close(self):
        pass


def test_notify_skips_when_secret_missing(monkeypatch):
    monkeypatch.delenv("LOCKIN_WEBHOOK_SECRET", raising=False)
    client = _Client()
    assert lock.notify_booking(name="Test", phone="5045550123", slot_iso="2026-12-08T10:00:00-06:00", client=client) is None
    assert client.calls == []


def test_notify_posts_secret_header_and_never_puts_it_in_the_body(monkeypatch):
    monkeypatch.setenv("LOCKIN_WEBHOOK_SECRET", "s3cret-value")
    monkeypatch.setenv("GEAUXLEADS_LOCKIN_URL", "https://example.test/api/lockin/booked")
    client = _Client()
    out = lock.notify_booking(name="Test", phone="5045550123", slot_iso="2026-12-08T10:00:00-06:00",
                              source="book", dry_run=True, client=client)
    assert out["dry_run"] is True
    url, body, headers = client.calls[0]
    assert url.endswith("/api/lockin/booked")
    assert body["phone"] == "5045550123" and body["dry_run"] is True and body["source"] == "book"
    assert "s3cret-value" not in str(body)
    assert headers["x-lockin-secret"] == "s3cret-value"


def test_notify_failure_returns_none(monkeypatch):
    monkeypatch.setenv("LOCKIN_WEBHOOK_SECRET", "s3cret-value")

    class Boom(_Client):
        def post(self, *a, **k):
            raise RuntimeError("down")

    assert lock.notify_booking(name="Test", phone="5045550123", slot_iso="2026-12-08T10:00:00-06:00", client=Boom()) is None
