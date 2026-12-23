import { writeAnalysisCatalogs } from './analysis-catalogs.mjs';
import { buildFeeds } from './build-feeds.mjs';
import fs from 'node:fs';
import { buildSourceHealth, writeRecentGdacs } from './source-health.mjs';
import { buildSearchIndex } from './search-index.mjs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { assertSnapshotReady, validateSnapshot } from './publish-snapshot.mjs';

export function checkSite(root, options = {}) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const assets = [...new Set([...html.matchAll(/(?:src|href)="([^"?#]+\.(?:js|css|svg))(?:\?[^"]*)?"/g)].map(match => match[1]))].sort();
  const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const digest = crypto.createHash('sha256');
  for (const asset of ['index.html', ...assets]) {
    if (path.isAbsolute(asset) || asset.includes('..') || asset.includes('://')) throw Error('Unexpected public asset');
    const content = fs.readFileSync(path.join(root, asset));
    if (asset !== 'index.html' && !worker.includes("'./" + asset + "'")) throw Error('Offline cache is missing ' + asset);
    digest.update(asset + '\0').update(content).update('\0');
  }
  const snapshot = validateSnapshot(JSON.parse(fs.readFileSync(path.join(root, 'public-data/warnings.json'), 'utf8')));
  const health = options.requireFresh === false ? { cities: Object.keys(snapshot.entries).length } : assertSnapshotReady(snapshot);
  return { version: digest.digest('hex').slice(0, 16), assets: assets.length, ...health };
}

export function minifyCss(css) {
  let out = '';
  let plain = '';
  const flushPlain = () => {
    if (!plain) return;
    out += plain
      .replace(/\s+/g, ' ')
      .replace(/\s*([{}:;,>~])\s*/g, (match, ch) => ch === ':' ? (match.startsWith(' ') ? ' :' : ':') : ch)
      .replace(/;}/g, '}');
    plain = '';
  };
  let i = 0;
  const len = css.length;
  while (i < len) {
    const ch = css[i];
    if (ch === '/' && css[i + 1] === '*') {
      plain += ' ';
      i += 2;
      while (i < len && !(css[i] === '*' && css[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      flushPlain();
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (css[j] === '\\') { j += 2; continue; }
        if (css[j] === quote) { j += 1; break; }
        j += 1;
      }
      out += css.slice(i, j);
      i = j;
      continue;
    }
    if ((ch === 'u' || ch === 'U') && css.slice(i, i + 4).toLowerCase() === 'url(') {
      flushPlain();
      let j = i + 4;
      let quote = '';
      while (j < len) {
        const c = css[j];
        if (quote) {
          if (c === '\\') { j += 2; continue; }
          if (c === quote) quote = '';
        } else if (c === '"' || c === "'") {
          quote = c;
        } else if (c === ')') {
          j += 1;
          break;
        }
        j += 1;
      }
      out += css.slice(i, j);
      i = j;
      continue;
    }
    plain += ch;
    i += 1;
  }
  flushPlain();
  return out.replace(/;}/g, '}').trim();
}

function shortHash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
}

export function bundleSite(root) {
  const indexPath = path.join(root, 'index.html');
  const workerPath = path.join(root, 'sw.js');
  let html = fs.readFileSync(indexPath, 'utf8');
  let worker = fs.readFileSync(workerPath, 'utf8');

  const cssRegex = /<link\s+rel="stylesheet"\s+href="(css\/[^"?]+)(?:\?[^"]*)?"\s*>/g;
  const cssMatches = [...html.matchAll(cssRegex)];
  const cssFiles = cssMatches.map(m => m[1]);
  const cssCombined = cssFiles.map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  const cssMinified = minifyCss(cssCombined);
  const cssBundle = 'css/app.' + shortHash(cssMinified) + '.css';
  fs.writeFileSync(path.join(root, cssBundle), cssMinified);

  const headEnd = html.indexOf('</head>');
  const themeMatch = headEnd !== -1 ? html.slice(0, headEnd).match(/<script\s+src="(js\/theme-init\.js)(?:\?[^"]*)?"([^>]*)><\/script>/) : null;
  if (!themeMatch) throw Error('Missing js/theme-init.js in <head>');
  const themeContent = fs.readFileSync(path.join(root, themeMatch[1]));
  const themeBundle = 'js/theme-init.' + shortHash(themeContent) + '.js';
  fs.writeFileSync(path.join(root, themeBundle), themeContent);

  const bodyStart = html.indexOf('<body');
  const bodySlice = bodyStart !== -1 ? html.slice(bodyStart) : html;
  const scriptRegex = /<script\s+src="(js\/[^"?]+)(?:\?[^"]*)?"[^>]*><\/script>/g;
  const scriptMatches = [...bodySlice.matchAll(scriptRegex)].filter(m => m[1] !== 'js/theme-init.js');
  const jsFiles = scriptMatches.map(m => m[1]);
  const jsCombined = jsFiles.map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n;\n');
  const jsBundle = 'js/app.' + shortHash(jsCombined) + '.js';
  fs.writeFileSync(path.join(root, jsBundle), jsCombined);

  let cssIndex = 0;
  html = html.replace(cssRegex, () => (cssIndex++ === 0 ? '<link rel="stylesheet" href="' + cssBundle + '">' : ''));
  html = html.replace(themeMatch[0], '<script src="' + themeBundle + '"></script>');

  const updatedBodyStart = html.indexOf('<body');
  let headPart = updatedBodyStart !== -1 ? html.slice(0, updatedBodyStart) : '';
  let bodyPart = updatedBodyStart !== -1 ? html.slice(updatedBodyStart) : html;
  let jsIndex = 0;
  bodyPart = bodyPart.replace(scriptRegex, (match, src) => {
    if (src === 'js/theme-init.js') return match;
    return jsIndex++ === 0 ? '<script src="' + jsBundle + '" defer></script>' : '';
  });
  html = headPart + bodyPart;
  // Clean up blank lines left behind by removed tags.
  html = html.replace(/^[ \t]*\r?\n(?=[ \t]*\r?\n)/gm, '');
  fs.writeFileSync(indexPath, html);

  const bundledSet = new Set([
    ...cssFiles.map(f => './' + f),
    ...jsFiles.map(f => './' + f),
    './js/theme-init.js'
  ]);
  worker = worker.replace(/const CORE_ASSETS = \[([\s\S]*?)\];/, (full, inner) => {
    const entries = [...inner.matchAll(/'([^']+)'/g)].map(m => m[1]);
    const kept = entries.filter(entry => !bundledSet.has(entry));
    for (const next of ['./' + cssBundle, './' + themeBundle, './' + jsBundle]) {
      if (!kept.includes(next)) kept.push(next);
    }
    return 'const CORE_ASSETS = [\n  ' + kept.map(item => "'" + item + "'").join(', ') + '\n];';
  });
  fs.writeFileSync(workerPath, worker);

  return { cssBundle, jsBundle, themeBundle, cssCount: cssFiles.length, jsCount: jsFiles.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const requireFresh = process.env.ALLOW_STALE_DATA !== '1';
  checkSite(root, { requireFresh });
  const bundled = bundleSite(root);
  console.log('Bundles built:', JSON.stringify(bundled));
  const health = checkSite(root, { requireFresh });
  const workerPath = path.join(root, 'sw.js');
  fs.writeFileSync(workerPath, fs.readFileSync(workerPath, 'utf8').replace(/const CACHE = 'ndw-shell-[^']+';/, "const CACHE = 'ndw-shell-" + health.version + "';"));
  const search = buildSearchIndex(root);
  const history = search.documents.filter(doc => /history/i.test(doc.category));
  const primary = search.documents.filter(doc => !/history/i.test(doc.category));
  fs.writeFileSync(path.join(root, 'public-data/search-index-history.json'), JSON.stringify({ documents: history }));
  fs.writeFileSync(path.join(root, 'public-data/search-index.json'), JSON.stringify({ version: 1, documents: primary, shards: ['public-data/search-index-history.json'] }));
  const folder = path.join(root, 'public-data');
  fs.writeFileSync(path.join(folder, 'source-health.json'), JSON.stringify(buildSourceHealth(folder)));
  writeRecentGdacs(folder);
  writeAnalysisCatalogs(folder);
  const feeds = buildFeeds(root);
  console.log('Feeds built:', JSON.stringify(feeds));
  console.log('Search documents:', search.documents.length);
  console.log('Site ready:', JSON.stringify(health));
}
