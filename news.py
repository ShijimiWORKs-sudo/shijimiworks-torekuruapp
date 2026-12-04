"""Fetch the official timeline. Run daily with Windows Task Scheduler."""
import json
import os
import urllib.request
from pathlib import Path
from datetime import datetime, timezone
from tempfile import NamedTemporaryFile

CACHE = Path(__file__).with_name('news.json')

def fetch(path):
    request = urllib.request.Request('https://api.x.com/2/' + path, headers={'Authorization': 'Bearer ' + os.environ['X_BEARER_TOKEN']})
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)

def update():
    user = fetch('users/by/username/ONEPIECE_trecru')['data']['id']
    posts = fetch(f'users/{user}/tweets?max_results=10')
    if 'errors' in posts or 'meta' not in posts:
        raise ValueError('公式Xを取得できませんでした')
    old = json.loads(CACHE.read_text(encoding='utf8')) if CACHE.exists() else {}
    entries = {p['id']: p for p in old.get('posts', [])}
    entries.update({p['id']: p for p in posts.get('data', [])})
    with NamedTemporaryFile(mode='w', encoding='utf8', dir=CACHE.parent, delete=False) as f:
        json.dump({'updated':datetime.now(timezone.utc).isoformat(), 'posts':sorted(entries.values(),key=lambda p:int(p['id']),reverse=True)}, f, ensure_ascii=False)
    os.replace(f.name,CACHE)

if __name__ == '__main__':
    update()
