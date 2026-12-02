// Build real entry points for the branch's catalog, for direct links on GitHub Pages.
import {appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {tmpdir} from 'node:os';
import {guideData} from './lib/guide-source.mjs';
import {assetHash} from './stamp-assets.mjs';
import '../assets/js/paths.js';

const root = new URL('../', import.meta.url);
const destination = mkdtempSync(resolve(process.env.RUNNER_TEMP || tmpdir(), 'kvm-pages-'));
const {pathFor, sections} = globalThis.KVMPaths;
for (const name of ['assets','data','img','sw.js','CNAME','content.json', ...readdirSync(root).filter(name => /^(?:article.*|legal)\.html$/.test(name))]) {
  cpSync(new URL(name, root), join(destination, name), {recursive:true});
}

const shell = readFileSync(new URL('index.html', root), 'utf8')
  .replace('<head>', '<head>\n<base href="/" data-archive-paths>\n<script src="/assets/js/paths.js?v=' + assetHash('assets/js/paths.js') + '"></script>')
  .replace(/href="#([^"]+)"/g, (original, route) => pathFor(route) ? 'href="' + pathFor(route) + '"' : original);
const origin = 'https://' + readFileSync(new URL('CNAME', root), 'utf8').trim();
const data = guideData();
const routes = new Set(sections);
for (const [prefix, values] of Object.entries({
  c:data.c, f:data.p, p:data.pl, e:data.ev, l:data.ln, ep:Object.values(data.episodes)
})) {
  for (const {id} of values) routes.add(prefix + '-' + id);
}
for (const [prefix, values] of Object.entries({
  w:data.routes, o:data.enc.orgs, r:data.enc.races,
  a:[...data.enc.artifacts, ...data.enc.materials, ...data.enc.stones]
})) {
  for (const [id] of values) routes.add(prefix + '-' + id);
}
for (const item of data.enc.gauntlets) routes.add('a-' + item[3]);
for (const file of readdirSync(root).filter(name => /^article-.*\.html$/.test(name))) routes.add(file.slice(0,-5));
routes.add('article-army');
// The reader also accepts early project+episode-number bookmarks.
const byNumber = new Map();
for (const ep of Object.values(data.episodes)) {
  const key = ep.projectId + '-' + ep.number;
  byNumber.set(key, (byNumber.get(key) || 0) + 1);
}
for (const [key,count] of byNumber) if (count === 1) routes.add('ep-' + key);
for (const [project, ids] of Object.entries(data.episodeLegacyKeys || {})) {
  for (const id of ids) if (data.episodes[id]) routes.add('ep-' + project + '-' + data.episodes[id].number);
}

for (const route of routes) {
  const path = pathFor(route);
  if (!path) throw new Error('Unsupported archive route ' + route);
  const dir = join(destination, path);
  mkdirSync(dir, {recursive:true});
  const html = shell.replaceAll(origin + '/"', origin + path + '"');
  writeFileSync(join(dir, 'index.html'), html);
}
writeFileSync(join(destination, '404.html'), shell.replace('<head>', '<head><meta name="robots" content="noindex">'));
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, 'directory=' + destination + '\n');
}
console.log('Built ' + routes.size + ' routes in ' + destination);
