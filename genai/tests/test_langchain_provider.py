import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest.mock import patch

import httpx
import pytest

from app import langchain_provider


def fake_ollama_get(url, **kwargs):
    status = 200 if url == "http://ollama:11434/api/tags" else 404
    return httpx.Response(status, request=httpx.Request("GET", url))


@pytest.fixture
def provider(monkeypatch):
    monkeypatch.setattr(langchain_provider, "OPENAI_BASE_URL", None)
    with patch("httpx.get", fake_ollama_get):
        yield langchain_provider


@pytest.fixture
def openai_server():
    requests = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            requests.append({"path": self.path, "auth": self.headers["Authorization"], "body": body})
            answer = json.dumps({
                "id": "1", "object": "chat.completion", "created": 0, "model": body["model"],
                "choices": [{"index": 0, "finish_reason": "stop",
                             "message": {"role": "assistant", "content": "Hello from Qwen"}}],
            }).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(answer)))
            self.end_headers()
            self.wfile.write(answer)

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}/api", requests
    server.shutdown()


@pytest.mark.parametrize("url", ["http://ollama:11434", "http://ollama:11434/"])
def test_local_ollama_is_detected(provider, monkeypatch, url):
    monkeypatch.setattr(provider, "OLLAMA_LOCAL_URL", url)

    assert provider.is_local() is True
    assert provider.create_llm().model == "llama3.2"


@pytest.mark.parametrize("disable_thinking", [True, False])
def test_openai_compatible_server_is_used_when_configured(provider, monkeypatch, openai_server, disable_thinking):
    url, requests = openai_server
    monkeypatch.setattr(provider, "OPENAI_BASE_URL", url)
    monkeypatch.setattr(provider, "OPENAI_API_KEY", "test-key")
    monkeypatch.setattr(provider, "OPENAI_MODEL", "some/qwen")
    monkeypatch.setattr(provider, "LLM_DISABLE_THINKING", disable_thinking)

    assert provider.create_llm().invoke("Hi").content == "Hello from Qwen"

    [request] = requests
    assert request["path"] == "/api/chat/completions"
    assert request["auth"] == "Bearer test-key"
    assert request["body"]["model"] == "some/qwen"
    if disable_thinking:
        assert request["body"]["chat_template_kwargs"] == {"enable_thinking": False}
    else:
        assert "chat_template_kwargs" not in request["body"]
