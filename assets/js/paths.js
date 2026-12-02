// The static Pages build and the browser use the same path vocabulary.
(function (root) {
  const families = {
    c: 'heroes', f: 'projects', ep: 'episodes', p: 'places', e: 'events',
    l: 'lines', w: 'watch', a: 'items', r: 'races', o: 'orgs', article: 'articles'
  };
  const sections = new Set(('home heroes catalog timeline encyclopedia watch map lines stones races teams universes links images orgs events legal articles admin admin/articles sacred-timeline post-credits infinity-stones artifacts weapons armor materials').split(' '));
  const aliases = {routes:'watch', 'routes-list':'watch', 'thematic-routes':'watch', doomsday:'f-doomsday', rights:'catalog', quiz:'home', deaths:'home', 'w-magic':'w-strange', 'w-cosmic':'watch', 'w-fantastic-four':'watch'};
  const prefixes = Object.fromEntries(Object.entries(families).map(([prefix, dir]) => [dir, prefix]));

  function pathFor(value) {
    const [key, ...params] = value.replace(/^#/, '').split('?');
    const route = Object.hasOwn(aliases, key) ? aliases[key] : key;
    const entity = /^(ep|article|[cfpelwaro])-([\w-]+)$/.exec(route);
    let path;
    if (entity) path = '/' + families[entity[1]] + '/' + entity[2] + '/';
    else if (sections.has(route)) path = route === 'home' ? '/' : '/' + route + '/';
    else return null;
    return params.length ? path + '?' + params.join('?') : path;
  }

  function routeFor(url) {
    const path = url.pathname.replace(/^\//, '').replace(/\/$/, '');
    if (!path || path === 'index.html') return 'home' + url.search;
    if (sections.has(path)) return path + url.search;
    const parts = path.split('/');
    if (parts.length === 2 && Object.hasOwn(prefixes, parts[0]) && /^[\w-]+$/.test(parts[1])) {
      return prefixes[parts[0]] + '-' + parts[1] + url.search;
    }
    return null;
  }

  root.KVMPaths = {pathFor, routeFor, sections};
  if (typeof document === 'undefined' || !document.querySelector('base[data-archive-paths]')) return;

  const app = root.KVMPaths;
  function updateMetadata() {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) return;
    const url = new URL(location.pathname, canonical.href).href;
    canonical.href = url;
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
  }
  app.current = () => '#' + (routeFor(location) || 'not-found');
  app.hrefRoute = a => {
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#')) return href;
    if (!href.startsWith('/') || href.startsWith('//')) return '';
    const route = routeFor(new URL(href, location.origin));
    return route ? '#' + route : '';
  };
  app.navigate = (route, replace = false, render = true) => {
    const path = pathFor(route);
    if (!path) return;
    if (path !== location.pathname + location.search + location.hash) {
      history[replace ? 'replaceState' : 'pushState'](history.state, '', path);
    }
    updateMetadata();
    if (render) window.dispatchEvent(new Event('kvmnavigate'));
  };

  function migrateBookmark() {
    if (!location.hash) return;
    const path = pathFor(location.hash);
    if (path) history.replaceState(history.state, '', path);
  }
  migrateBookmark();
  document.addEventListener('DOMContentLoaded', updateMetadata, {once:true});
  window.addEventListener('popstate', () => {
    migrateBookmark();
    updateMetadata();
    window.dispatchEvent(new Event('kvmnavigate'));
  });
  // Some embedded/older scripts still assign location.hash.
  window.addEventListener('hashchange', () => {
    if (!pathFor(location.hash)) return;
    migrateBookmark();
    updateMetadata();
    window.dispatchEvent(new Event('kvmnavigate'));
  });

  function promote(a) {
    const hash = a.getAttribute('href');
    if (!hash || hash[0] !== '#') return;
    const reader = a.closest('.archive-reader');
    if (reader && document.getElementById(hash.slice(1))?.closest('.archive-reader') === reader) return;
    const path = pathFor(hash);
    if (path) a.setAttribute('href', path);
  }
  // Existing content, search results and editor inserts share one link boundary.
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') { if (record.target.matches('a')) promote(record.target); continue; }
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches('a[href^="#"]')) promote(node);
        for (const a of node.querySelectorAll('a[href^="#"]')) promote(a);
      }
    }
  }).observe(document.documentElement, {subtree:true, childList:true, attributes:true, attributeFilter:['href']});

  window.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const a = event.target.closest?.('a[href]');
    if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self') || a.origin !== location.origin) return;
    const route = app.hrefRoute(a);
    if (!route || !pathFor(route)) return;
    event.preventDefault();
    app.navigate(route);
  });
})(globalThis);
