// Tells search engines (Bing, Yandex, Naver, Seznam...) which pages changed.
// Reads the live sitemap, hashes the visible text of every page, compares it
// with the hashes from the previous run and submits the difference to IndexNow.
//
// Env: SITE_URL, INDEXNOW_KEY, STATE_FILE. Set DRY_RUN=1 to submit nothing.
// TRUST_LASTMOD=1 compares the sitemap's <lastmod> instead of the page text,
// for sites whose dates are real and whose HTML varies between requests.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const { SITE_URL, INDEXNOW_KEY, STATE_FILE = '.indexnow-state.json', DRY_RUN, TRUST_LASTMOD } = process.env;
const site = new URL(SITE_URL);

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'indexnow-script' },
        signal: AbortSignal.timeout(20_000),
      });
      if (response.status < 500 && response.status !== 429) return response;
      if (attempt === 3) return response;
    } catch (error) {
      if (attempt === 3) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
}

function visibleText(html) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
  const description = html.match(/<meta[^>]+name="description"[^>]*>/i)?.[0] ?? '';
  const main = html.match(/<main[\s>][\s\S]*<\/main>/i)?.[0] ?? html.match(/<body[\s\S]*<\/body>/i)?.[0] ?? html;
  const text = main
    .replace(/<(script|style|noscript|svg|template)[\s>][\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  return [title, description, text].join('\n').trim();
}

async function hashPage(url) {
  const response = await get(url).catch(() => null);
  if (!response?.ok) return null;
  return createHash('sha256').update(visibleText(await response.text())).digest('hex').slice(0, 16);
}

const key = await get(new URL(`/${INDEXNOW_KEY}.txt`, site));
if (!key.ok || (await key.text()).trim() !== INDEXNOW_KEY) {
  throw new Error(`Key file ${site.origin}/${INDEXNOW_KEY}.txt is not live yet; deploy the site first`);
}

const sitemap = await get(new URL('/sitemap.xml', site));
if (!sitemap.ok) throw new Error(`sitemap.xml returned ${sitemap.status}`);
const lastmod = new Map();
for (const [entry] of (await sitemap.text()).matchAll(/<url>[\s\S]*?<\/url>/g)) {
  const url = entry.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1].replaceAll('&amp;', '&');
  if (url && new URL(url).host === site.host) lastmod.set(url, entry.match(/<lastmod>\s*([^<\s]+)/)?.[1]);
}
if (!lastmod.size) throw new Error(`No ${site.host} URLs in the sitemap`);

const previous = JSON.parse(await readFile(STATE_FILE, 'utf8').catch(() => '{}'));
const current = {};
const queue = [...lastmod.keys()];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      // A page that fails to load keeps its old hash and is checked again next run.
      const date = TRUST_LASTMOD && lastmod.get(url);
      const hash = date || ((await hashPage(url)) ?? previous[url]);
      if (hash) current[url] = hash;
    }
  }),
);

// Pages that left the sitemap are sent too, so search engines notice they are gone.
const changed = [...new Set([...Object.keys(previous), ...Object.keys(current)])]
  .filter((url) => previous[url] !== current[url])
  .sort();
console.log(`${Object.keys(current).length} pages checked, ${changed.length} changed`);
for (const url of changed) console.log(`  ${url}`);

if (changed.length && !DRY_RUN) {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: site.host, key: INDEXNOW_KEY, urlList: changed.slice(0, 10_000) }),
  });
  if (!response.ok) throw new Error(`IndexNow returned ${response.status}: ${await response.text()}`);
  console.log(`IndexNow accepted the pages (${response.status})`);
}
await writeFile(STATE_FILE, JSON.stringify(current, null, 2));
