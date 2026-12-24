// node dev/shot.mjs url::out::WxH ...
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node22/lib/node_modules/'); const { chromium } = require('playwright');
const root = '/home/user/stick/game', mt = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const s = http.createServer((q, a) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': mt[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); a.end(e ? '' : d); })).listen(0);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
await Promise.all(process.argv.slice(2).map(async arg => { const [u, out, sz] = arg.split('::'); const [w, h] = (sz || '1440x900').split('x').map(Number); const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', m => console.log(m.text().slice(0, 500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 700))); await p.goto(`http://localhost:${s.address().port}/${u}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 12000 }).catch(() => console.log('timeout', u)); await p.screenshot({ path: out, type: 'jpeg', quality: 88, fullPage: true }); await p.close(); }));
await b.close(); s.close();
