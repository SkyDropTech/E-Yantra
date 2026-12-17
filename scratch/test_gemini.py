import os
import urllib.request
import urllib.error
import json

api_key = os.environ.get("GEMINI_API_KEY", "")
models = [
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-1.5-flash",
]

payload = {
    "contents": [{"parts": [{"text": "Say OK"}]}]
}
data = json.dumps(payload).encode("utf-8")

for m in models:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={api_key}"
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            text = body['candidates'][0]['content']['parts'][0]['text'].strip()
            print(f"MODEL {m}: SUCCESS -> {text}")
            break
    except urllib.error.HTTPError as e:
        print(f"MODEL {m}: HTTP {e.code}")
    except Exception as ex:
        print(f"MODEL {m}: ERR {ex}")
