"""Check the exact Pages artifact including every indexable page, without third-party packages."""
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from hashlib import sha1
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

root = Path(sys.argv[1]).resolve()
origin = 'https://' + (root / 'CNAME').read_text().strip()
ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
errors = []

def sitemap(name):
    doc = ET.parse(root / name)
    locations = [el.text for el in doc.findall('.//s:loc', ns)]
    if doc.getroot().tag.endswith('sitemapindex'):
        return [url for sub in locations for url in sitemap(urlsplit(sub).path.lstrip('/'))]
    return locations

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = {}
        self.links = []
        self.h1 = 0
        self.field = ''
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta':
            self.tags[a.get('name') or a.get('property')] = a.get('content')
        elif tag == 'link' and a.get('rel') == 'canonical':
            self.tags['canonical'] = a['href']
        elif tag in ('a', 'img', 'script', 'link') and (a.get('href') or a.get('src')):
            self.links.append((tag, a.get('href') or a.get('src')))
        elif tag == 'h1':
            self.h1 += 1
        if tag == 'title' or (tag == 'script' and a.get('type') == 'application/ld+json'):
            self.field = 'title' if tag == 'title' else 'schema'
    def handle_endtag(self, tag):
        if tag in ('title','script'):
            self.field = ''
    def handle_data(self, data):
        if self.field:
            self.tags[self.field] = self.tags.get(self.field, '') + data

def check_release_assets():
    html = (root / 'index.html').read_text()
    match = re.search(r'<script type="application/json" id="kvm-data-files">(.*?)</script>', html, re.S)
    if not match:
        errors.append('Missing release manifest')
        return
    manifest = json.loads(match[1])
    paths = [manifest.get('app'), manifest.get('content')]
    for file in manifest['files'] + [f for group in manifest.get('lazy', {}).values() for f in group]:
        paths.append(file.get('releaseURL'))
    paths.extend(re.findall(r'(?:src|href)="(/assets/(?:css|js)/[^"]+)"', html))
    for url in set(paths):
        filename = re.fullmatch(r'/(.+)\.([a-f0-9]{10})(\.[a-z]+)', url or '')
        target = root / (url or '').lstrip('/')
        if not filename or not target.is_file() or sha1(target.read_bytes()).hexdigest()[:10] != filename[2]:
            errors.append(f'Missing or stale versioned release asset: {url}')

check_release_assets()
urls = sitemap('sitemap.xml')
public = set(urls)
if len(public) != len(urls):
    errors.append('Duplicate sitemap entries')
for file in root.rglob('index.html'):
    path = '/' + file.parent.relative_to(root).as_posix().strip('.') 
    url = origin + path.rstrip('/') + '/'
    if url not in public:
        head = file.read_text().split('</head>', 1)[0]
        if 'content="noindex"' not in head and 'http-equiv="refresh"' not in head:
            errors.append('Missing from sitemap: '+url)
unique = {k:set() for k in ('title','description')}
graph = {}
for url in urls:
    path = urlsplit(url).path
    if not url.startswith(origin + '/') or url != origin+path or not path.endswith('/'):
        errors.append('Invalid sitemap URL '+url)
    page = Page()
    page.feed((root / path.lstrip('/') / 'index.html').read_text())
    t = page.tags
    if t.get('canonical') != url or t.get('og:url') != url or page.h1 != 1 or t.get('robots') == 'noindex':
        errors.append(f'{path} canonical / H1 ({page.h1}) / robots')
    for key in unique:
        if not t.get(key) or t[key] in unique[key]:
            errors.append(f'{path} missing or duplicate {key}')
        unique[key].add(t.get(key))
    for k in ('og:title','og:description','og:image','twitter:card','twitter:image'):
        if not t.get(k):
            errors.append(f'{path} missing {k}')
    graph[url] = set()
    schema = json.loads(t.get('schema','null'))
    if not schema or schema['@graph'][0]['url'] != url:
        errors.append(path+' schema')
    for obj in schema['@graph']:
        if obj['@type'] == 'BreadcrumbList' and any(not b.get('name') for b in obj['itemListElement']):
            errors.append(path+' breadcrumb')
    for tag, ref in page.links + [('img', t['og:image'])]:
        if ref.startswith('#'):
            continue
        dest = urlsplit(urljoin(origin+'/', ref))  # published <base href="/">
        if dest.netloc != urlsplit(origin).netloc:
            continue
        target = root / unquote(dest.path).lstrip('/')
        if target.is_dir():
            target = target / 'index.html'
        if not target.is_file():
            errors.append(f'{path} broken {tag}: {ref}')
        if tag == 'a' and origin+dest.path in public:
            graph[url].add(origin+dest.path)
seen = set()
queue = [origin+'/']
while queue:
    url = queue.pop()
    if url not in seen:
        seen.add(url)
        queue.extend(graph.get(url, set()) - seen)
errors.extend('Unreachable '+url for url in sorted(public-seen))
robots = (root/'robots.txt').read_text()
if 'Sitemap: '+origin+'/sitemap.xml' not in robots or re.search(r'^Disallow:\s*/', robots, re.M|re.I):
    errors.append('robots.txt')
if 'noindex' not in (root/'404.html').read_text():
    errors.append('404 robots')
print(f'{len(public)} pages, {len(seen)} reachable, {sum(map(len,graph.values()))} internal connections, {len(errors)} errors')
if errors:
    print('\n'.join(errors))
    sys.exit(1)
