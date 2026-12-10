"""Minimal DashScope OpenAI-compatible chat client.

Set DASHSCOPE_API_KEY in the environment before use. This module uses only
Python's standard library and never prints or stores the API key.
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any

DEFAULT_ENDPOINT = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"
DEFAULT_MODEL = "qwen-flash"


class ModelClientError(RuntimeError):
    """Base class for model request and response errors."""


class ModelAPIError(ModelClientError):
    """The API returned an error or an unreadable response."""


@dataclass
class ModelClient:
    """Call a DashScope-compatible chat completions endpoint."""

    api_key: str | None = None
    model: str = DEFAULT_MODEL
    endpoint: str = DEFAULT_ENDPOINT
    timeout: float = 30.0

    def __post_init__(self) -> None:
        self.api_key = self.api_key or os.getenv("DASHSCOPE_API_KEY")
        if not self.api_key:
            raise ModelClientError(
                "Missing API key. Set the DASHSCOPE_API_KEY environment variable."
            )
        if not self.endpoint.startswith("https://"):
            raise ValueError("endpoint must use HTTPS")
        if self.timeout <= 0:
            raise ValueError("timeout must be greater than 0")

    def chat(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> dict[str, Any]:
        """Return the parsed API response, including the raw model content.

        messages follows the Chat Completions format, for example:
        [{"role": "user", "content": "只输出 JSON"}].
        JSON contract validation and retry policy are intentionally left to
        the caller/team integration contract.
        """
        if not messages:
            raise ValueError("messages must contain at least one message")
        for item in messages:
            if not isinstance(item, dict) or not isinstance(item.get("role"), str) or not isinstance(item.get("content"), str):
                raise ValueError("each message must contain string role and content fields")

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
        }
        if max_tokens is not None:
            if max_tokens <= 0:
                raise ValueError("max_tokens must be greater than 0")
            payload["max_tokens"] = max_tokens

        request = urllib.request.Request(
            self.endpoint,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as response:
                body = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise ModelAPIError(f"Model API returned HTTP {exc.code}: {detail}") from None
        except urllib.error.URLError as exc:
            # Do not include request headers or credentials in error messages.
            raise ModelAPIError(f"Could not reach model API: {exc.reason}") from None
        except TimeoutError:
            raise ModelAPIError(f"Model API request timed out after {self.timeout:g}s") from None

        try:
            result = json.loads(body)
            content = result["choices"][0]["message"]["content"]
        except (json.JSONDecodeError, KeyError, IndexError, TypeError) as exc:
            raise ModelAPIError("Model API response did not match the expected chat completion format") from exc
        if not isinstance(content, str):
            raise ModelAPIError("Model response content was not text")
        return {"content": content, "response": result}


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Send one prompt to DashScope qwen-flash.")
    parser.add_argument("prompt", help="Text prompt to send")
    parser.add_argument("--system", default="You are a helpful assistant.")
    parser.add_argument("--timeout", type=float, default=30.0)
    args = parser.parse_args()

    try:
        client = ModelClient(timeout=args.timeout)
        answer = client.chat([
            {"role": "system", "content": args.system},
            {"role": "user", "content": args.prompt},
        ])
        print(answer["content"])
    except (ModelClientError, ValueError) as exc:
        raise SystemExit(f"Error: {exc}")

