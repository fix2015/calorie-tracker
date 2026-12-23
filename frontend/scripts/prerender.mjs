/**
 * Runs after `vite build` (web only, not in build:cap). Writes one HTML file per public page and language, with the
 * page text, title, canonical and hreflang tags already in it, plus app.html (empty shell for the signed-in
 * routes, not indexed) and sitemap.xml. nginx.prod.conf maps URLs to these files.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8'));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SEO_BLOCK = /<!--seo-->[\s\S]*<!--\/seo-->/;
const ROOT_DIV = '<div id="root"></div>';
if (!SEO_BLOCK.test(template) || !template.includes(ROOT_DIV)) throw new Error('index.html markers not found');

// Browser globals that modules touch while loading. The pages only read them inside effects.
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() {}, removeItem() {} } });

const vite = await createServer({ root, mode: 'production', appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });

/** CSS and JS chunks of a lazy page, so the prerendered HTML is styled before any script runs. */
function chunkTags(source) {
  const css = new Set();
  const js = new Set();
  const walk = (key) => {
    const chunk = manifest[key];
    if (!chunk || js.has(chunk.file) || chunk.isEntry) return;
    js.add(chunk.file);
    (chunk.css || []).forEach((f) => css.add(f));
    (chunk.imports || []).forEach(walk);
  };
  if (!manifest[source]) throw new Error(`no chunk for ${source}`);
  walk(source);
  return [...[...css].map((f) => `<link rel="stylesheet" crossorigin href="/${f}">`), ...[...js].map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`)];
}
const SOURCES = { home: 'src/pages/LandingPage.jsx', calculator: 'src/pages/CalculatorPage.jsx', terms: 'src/pages/TermsPage.jsx', privacy: 'src/pages/PrivacyPage.jsx' };

// "/" is English; visitors with another language go to theirs. Not for signed-in people: "/" is their feed.
const LANGUAGE_REDIRECT = `<script>try{if(!localStorage.accessToken){var l=localStorage.appLanguage||(navigator.languages||[navigator.language]).map(function(x){return x.slice(0,2).toLowerCase()}).find(function(x){return/^(en|uk|es|fr|de|pl)$/.test(x)});if(l&&/^(uk|es|fr|de|pl)$/.test(l))location.replace('/'+l+location.search+location.hash)}}catch(e){}</script>`;
// Signed-in people never see the prerendered page flash before their own
const HIDE_FOR_USERS = `<script>try{if(localStorage.accessToken){document.documentElement.classList.add('booting')}}catch(e){}</script><style>.booting #root{visibility:hidden}</style>`;
const CLEAR_FOR_USERS = `<script>if(document.documentElement.classList.contains('booting')){document.getElementById('root').textContent='';document.documentElement.classList.remove('booting')}</script>`;

function structuredData(page, url, description, site) {
  const org = { '@type': 'Organization', '@id': `${site}/#org`, name: 'Calorize', url: `${site}/`, logo: `${site}/icons/icon-512.png` };
  if (page.render === 'home') {
    return [org,
      { '@type': 'WebSite', '@id': `${site}/#site`, name: 'Calorize', url: `${site}/`, publisher: { '@id': org['@id'] } },
      { '@type': 'MobileApplication', name: 'Calorize', operatingSystem: 'iOS', applicationCategory: 'HealthApplication', url, description, inLanguage: page.lang, installUrl: 'https://apps.apple.com/app/id6819706002', offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' } }];
  }
  if (page.render === 'calculator') {
    return [org, { '@type': 'WebApplication', name: 'Calorize', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', applicationCategory: 'HealthApplication', url, description, inLanguage: page.lang, publisher: { '@id': org['@id'] }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' } }];
  }
  return null;
}

try {
  const { PAGES, SITE, renderPage } = await vite.ssrLoadModule('/src/prerender.jsx');
  const abs = (path) => SITE + path;

  for (const page of PAGES) {
    const { html, title, description } = await renderPage(page);
    if (page.render && html.length < 2000) throw new Error(`${page.path}: rendered almost nothing`);
    if (/^(seo|calc|landing)\./.test(title + description)) throw new Error(`${page.path}: missing translation`);
    const url = abs(page.path);
    const data = structuredData(page, url, description, SITE);
    const head = [
      page.path === '/' && LANGUAGE_REDIRECT,
      page.render && HIDE_FOR_USERS,
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(description)}" />`,
      page.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
      ...(page.alternates ? [
        ...Object.entries(page.alternates).map(([lang, path]) => `<link rel="alternate" hreflang="${lang}" href="${abs(path)}" />`),
        `<link rel="alternate" hreflang="x-default" href="${abs(page.alternates.en)}" />`] : []),
      '<meta property="og:type" content="website" />',
      '<meta property="og:site_name" content="Calorize" />',
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(description)}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${abs('/og.png')}" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      '<meta name="twitter:card" content="summary_large_image" />',
      data && `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c')}</script>`,
    ].filter(Boolean).join('\n    ');
    // Functions as replacements: "$" in the text must not be read as a pattern
    const out = template
      .replace('<html lang="en">', `<html lang="${page.lang}">`)
      .replace(SEO_BLOCK, () => head)
      // After the app's own stylesheet, the order the app loads them in
      .replace('</head>', () => `${page.render ? `  ${chunkTags(SOURCES[page.render]).join('\n    ')}\n  ` : ''}</head>`)
      .replace(ROOT_DIV, () => `<div id="root">${html}</div>${html ? CLEAR_FOR_USERS : ''}`);
    const file = join(dist, page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, out);
  }

  writeFileSync(join(dist, 'app.html'), template.replace(SEO_BLOCK, '<title>Calorize</title>\n    <meta name="robots" content="noindex" />'));

  const urls = PAGES.filter((p) => !p.noindex).map((p) => {
    const alternates = p.alternates
      ? [...Object.entries(p.alternates), ['x-default', p.alternates.en]].map(([l, path]) => `\n    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(path)}"/>`).join('') : '';
    return `  <url>\n    <loc>${abs(p.path)}</loc>${alternates}\n  </url>`;
  });
  urls.push(`  <url>\n    <loc>${abs('/support/')}</loc>\n  </url>`);
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
  rmSync(join(dist, '.vite'), { recursive: true });
  console.log(`prerendered ${PAGES.length} pages`);
} finally {
  await vite.close();
}
