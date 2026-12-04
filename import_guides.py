"""Build a factual guide index from the GameWith Garp hub. Requires lxml."""
import concurrent.futures
import json
import re
import urllib.request
from pathlib import Path
from lxml import html

ROOT = Path(__file__).resolve().parent
HUB = 'https://xn--pck6bvfc.gamewith.jp/article/show/108237'
ACTIONS = ('通常攻撃','ターン稼ぎ','入れ替え','発動','撃破','PERFECT','GREAT','GOOD','ミス攻撃','温存','突破')
def page(url):
    with urllib.request.urlopen(url, timeout=25) as resp:
        return html.fromstring(resp.read().decode('utf-8'))

def cards(node):
    ids = []
    for img in node.xpath('.//img'):
        found = re.search(r'/f(\d+)\.png', img.get('data-original','') or img.get('src',''))
        if found:
            ids.append(found[1])
    return ids

def extract(entry):
    group, variant, url = entry
    doc = page(url)
    teams = []
    for party in doc.xpath('//div[contains(concat(" ",normalize-space(@class)," ")," party ")]'):
        team = cards(party)
        if len(team) != 6:
            continue
        heading = party.xpath('preceding::h3[1]')
        steps = []
        support = []
        ship = ''
        for node in party.itersiblings():
            if node.tag in ('h2','h3'):
                break
            if 'サポートキャラ' in node.text_content()[:12]:
                support = cards(node)
            for li in node.xpath('./li'):
                if li.text_content().startswith('船：'):
                    ship = li.text_content()[2:32]
            if node.tag != 'table':
                continue
            stage = ''
            for row in node.xpath('.//tr'):
                line = row.text_content()
                match = re.search(r'([\d〜~～・]+階|ボス戦)(?:の攻略手順|の立ち回り|の攻略)',line)
                if match:
                    stage = match[1]
                actions = [a for a in ACTIONS if a in line]
                if stage and actions:
                    steps.append([stage, actions])
        teams.append(dict(title=heading[0].text_content() if heading else '',cards=team,support=support,ship=ship,steps=steps))
    return dict(group=group, variant=variant,url=url,teams=teams)

def main():
    hub = page(HUB)
    entries = []
    for h in hub.xpath('//h3'):
        title = h.text_content()
        match = re.search(r'ガープからの挑戦「(.+)」攻略', title)
        if match or title == '攻略記事はこちら':
            for a in h.xpath('following::table[1]//a'):
                url = a.get('href','')
                if re.fullmatch(r'https://xn--pck6bvfc.gamewith.jp/article/show/\d+',url):
                    entries.append((match[1] if match else '通常',a.text_content(),url))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        data = list(pool.map(extract,entries))
    if not data or not any(p['teams'] for p in data):
        raise ValueError('攻略例を取得できませんでした')
    target = ROOT/'guides.js'
    temp = target.with_suffix('.tmp')
    temp.write_text('globalThis.garpGuides='+json.dumps(data,ensure_ascii=False)+';',encoding='utf8')
    temp.replace(target)
    print(len(data),sum(len(p['teams']) for p in data))

if __name__ == '__main__':
    main()
