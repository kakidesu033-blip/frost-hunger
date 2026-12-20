"""Frost Hunger public release contract. Python 3.11+ and Node, no packages."""
import argparse
import hashlib
import io
import json
import re
import subprocess
import tomllib
import urllib.request
import zipfile
from html.parser import HTMLParser
from pathlib import Path

REPO = 'kakidesu033-blip/frost-hunger'
BASE = 'https://github.com/' + REPO + '/releases/'
API = 'https://api.github.com/repos/' + REPO + '/releases/latest'
SITE = 'https://kakidesu033-blip.github.io/frost-hunger/'
LOCK = Path('release-review.json')
README = Path('README.md')
SCRIPT = Path('docs/latest-mod.js')
SLOTS = {'index.html': ['download', 'current'], 'start.html': ['download', 'file'],
         'download.html': ['redirect']}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def get(url, limit=4_000_000):
    req = urllib.request.Request(url, headers={'Cache-Control': 'no-cache',
                                               'User-Agent': 'Frost-Hunger-docs'})
    with urllib.request.urlopen(req, timeout=45) as response:
        data = response.read(limit + 1)
    require(len(data) <= limit, 'Oversized response')
    return data


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inspect_release(release):
    tag = release['tag_name']
    require(re.fullmatch(r'v[0-9]+\.[0-9]+\.[0-9]+', tag) and
            release['draft'] is False and release['prerelease'] is False, 'Not a stable release')
    name = 'Frost-Hunger-' + tag[1:] + '.jar'
    url = BASE + 'download/' + tag + '/' + name
    assets = [a for a in release['assets'] if a['name'] == name]
    require(len(assets) == 1 and assets[0]['browser_download_url'] == url and
            assets[0]['state'] == 'uploaded' and assets[0]['size'] > 0, 'Expected ' + name)
    return tag, assets[0]


def check_jar(tag, asset, data):
    require(len(data) == asset['size'] and asset['digest'] == 'sha256:' + digest(data),
            'Release JAR size or SHA-256 mismatch')
    with zipfile.ZipFile(io.BytesIO(data)) as jar:
        meta = jar.getinfo('META-INF/mods.toml')
        require(meta.file_size < 100000, 'Invalid Forge metadata')
        mods = tomllib.loads(jar.read(meta).decode('utf-8-sig'))['mods']
        require([m['version'] for m in mods if m['modId'] == 'frostline'] == [tag[1:]],
                'Forge version differs from release tag')


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.slots, self.scripts, self.hrefs = [], [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'a':
            href = a.get('href', '')
            self.hrefs.append(href)
            if 'data-fh' in a:
                require(href == BASE + 'latest', 'Invalid fallback')
                self.slots.append(a['data-fh'])
        if tag == 'script' and 'latest-mod.js' in a.get('src', ''):
            self.scripts.append(a['src'])


def validate(path, text, tag):
    if path == README:
        require(text.count('ガイドの確認対象　' + chr(96) + tag + chr(96)) == 1,
                'README review version differs from ' + tag)
        require('](' + SITE + 'download.html)' in text and '](' + BASE + 'latest)' in text,
                'README must use the stable download and release URLs')
        require(re.findall(r'(?<![\w.])v?\d+\.\d+\.\d+(?![\w.])', text.replace('1.20.1', '').replace('47.3.5', '').replace('2.6.4', '')) == [tag],
                'Unexpected README version')
    else:
        page = Page()
        page.feed(text)
        slots = SLOTS.get(path.name, [])
        require(page.slots == slots and page.scripts == (['latest-mod.js?stable=1'] if slots else []),
                str(path) + ': download controls or resolver changed')
        if path.name == 'index.html':
            before, marker, history = text.partition('<section class="section" id="updates">')
            notes, end, after = history.partition('</section>')
            require(marker and end and notes.split('<article>', 1)[-1].startswith('<b>' + tag + '<br>正式版')
                    and BASE + 'tag/' + tag + '"' in notes.split('</article>', 1)[0],
                    'Missing current release notes: ' + tag)
            text = before + notes.split('<article>', 1)[0] + after
        require('開発版 v' not in text and not re.search(r'v[0-9]+\.[0-9]+\.[0-9]+', text),
                str(path) + ': stale version outside release history')
        for href in page.hrefs:
            if '/releases/' in href:
                require(href == BASE + 'latest' or (path.name == 'index.html' and
                        re.fullmatch(re.escape(BASE) + r'tag/v\d+\.\d+\.\d+', href)),
                        str(path) + ': noncanonical release URL')
    require(not re.search(r'\.jar\b|/releases/(?:download|latest/download|tag)/', text, re.I),
            str(path) + ': pinned distribution reference')


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument('--review', metavar='TAG', help='Record an explicitly reviewed version')
    parser.add_argument('--live', action='store_true')
    args = parser.parse_args()
    release = json.loads(get(API))
    tag, asset = inspect_release(release)
    print(tag, asset['name'], asset['digest'], flush=True)
    check_jar(tag, asset, get(asset['browser_download_url'], 128_000_000))
    subprocess.run(['node', 'test-release.cjs'], input=json.dumps(release).encode(), check=True)
    pages = sorted(Path('docs').rglob('*.html'))
    require(set(SLOTS) <= {p.name for p in pages}, 'Missing download pages')
    review = {'tag': tag, 'jar': asset['digest'], 'notes': digest((release['body'] or '').encode()),
              'files': {}}
    for path in [README, SCRIPT, *pages]:
        text = path.read_text(encoding='utf-8')
        if path != SCRIPT:
            validate(path, text, tag)
        if args.live and path != README:
            live = get(SITE + path.relative_to('docs').as_posix()).decode().replace('\r\n', '\n')
            require(live == text, str(path) + ': deployed content differs')
        review['files'][path.as_posix()] = digest(text.encode())
        print('checked', path)
    if args.review:
        require(args.review == tag, 'Refusing to record a different release')
        LOCK.write_text(json.dumps(review, indent=2) + '\n', encoding='utf-8')
    expected = json.loads(LOCK.read_text(encoding='utf-8'))
    if expected != review:
        for name in set(expected['files']) | set(review['files']):
            if expected['files'].get(name) != review['files'].get(name):
                print('Review required:', name)
        raise ValueError('Release or documents changed. Follow AGENTS.md before recording review.')


if __name__ == '__main__':
    run()
