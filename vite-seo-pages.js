import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { projectDetails } from './src/site/data/projectDetails.js';
import { toProjectList } from './src/site/lib/viewModel.js';

/**
 * After each build, writes what crawlers need before any JavaScript runs:
 *   work/<slug>/index.html  one page per project with its own title, description and canonical
 *   404.html                served by Vercel, with a 404 status, for unknown addresses
 *   sitemap.xml             the home page plus every project
 * Projects added from /admin get their page on the next deploy.
 */
const SITE = 'https://devayomide.vercel.app';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function fetchRows(env, warn) {
  try {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/projects?select=*`, {
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    warn(`Supabase not reachable (${e.message}); using the projects listed in projectDetails.js`);
    return Object.entries(projectDetails).map(([title, d]) => ({ title, description: d.overview }));
  }
}

/** Replace exactly one match, and fail the build if index.html no longer has it. */
function swap(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`seo-pages: ${pattern} not found in index.html`);
  return html.replace(pattern, () => value);
}

function projectPage(html, p) {
  const url = `${SITE}/work/${p.slug}`;
  const title = `${p.title} — Ayomide Taiwo`;
  const description = `${p.title} by Ayomide Taiwo, AI engineer: ${p.summary}`;
  const image = p.image ? new URL(p.image, SITE).href : `${SITE}/mypic.jpg`;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: p.title,
    description: p.summary,
    url,
    image,
    creator: { '@type': 'Person', '@id': `${SITE}/#person`, name: 'Ayomide Taiwo', url: `${SITE}/` },
  };
  const links = [['Live', p.links.live], ['Demo', p.links.demo], ['Code', p.links.source]].filter(([, u]) => u);
  const list = (tag, items) => (items.length ? `<${tag}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>` : '');

  let out = html;
  out = swap(out, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  out = swap(out, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`);
  for (const [attr, name, value] of [
    ['name', 'title', title], ['name', 'description', description],
    ['property', 'og:url', url], ['property', 'og:title', title], ['property', 'og:description', p.summary],
    ['property', 'og:image', image], ['property', 'og:image:alt', `${p.title} screenshot`],
    ['property', 'twitter:url', url], ['property', 'twitter:title', title], ['property', 'twitter:description', p.summary],
    ['property', 'twitter:image', image],
  ]) out = swap(out, new RegExp(`<meta ${attr}="${name}"[^>]*>`), `<meta ${attr}="${name}" content="${esc(value)}" />`);
  out = swap(out, /<\/head>/, `  <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n  </head>`);
  return swap(out, /(?<=<noscript>\s*<main[^>]*>)[\s\S]*?(?=<\/main>)/, `
        <h1>${esc(p.title)}</h1>
        <p>${esc(p.summary)}</p>
        <p>From the portfolio of <a href="/">Ayomide Taiwo</a>. ${esc([p.award, p.event].filter(Boolean).join(', '))}.</p>
        <p>${esc(p.overview)}</p>
        ${list('ul', p.features)}
        ${list('ol', p.how)}
        <p>${links.map(([t, u]) => `<a href="${esc(u)}">${t}</a>`).join(' · ')}</p>
      `);
}

function notFoundPage(html) {
  let out = swap(html, /<title>[^<]*<\/title>/, '<title>Not found — Ayomide Taiwo</title>');
  out = swap(out, /<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex" />');
  out = swap(out, /\s*<link rel="canonical"[^>]*>/, '');
  return swap(out, /(?<=<noscript>\s*<main[^>]*>)[\s\S]*?(?=<\/main>)/, '<h1>Not found</h1><p><a href="/">Back to the home page</a></p>');
}

export default function seoPages(env) {
  let outDir;
  return {
    name: 'seo-pages',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    async closeBundle() {
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      const projects = toProjectList(await fetchRows(env, (m) => this.warn(m)));
      for (const p of projects) {
        await mkdir(join(outDir, 'work', p.slug), { recursive: true });
        await writeFile(join(outDir, 'work', p.slug, 'index.html'), projectPage(html, p));
      }
      await writeFile(join(outDir, '404.html'), notFoundPage(html));
      const urls = [`${SITE}/`, ...projects.map((p) => `${SITE}/work/${p.slug}`)];
      await writeFile(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
      this.info(`wrote ${projects.length} project pages, 404.html and sitemap.xml`);
    },
  };
}
