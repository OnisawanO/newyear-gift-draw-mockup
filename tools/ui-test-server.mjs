import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockFetch } from './mock-api.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mock = createMockFetch();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/__mock' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const result = await mock('', { body });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(await result.json()));
      return;
    }
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep)) throw new Error('Invalid path');
    if (!/^\/(index\.html|styles\.css|js\/[a-z-]+\.js|assets\/[a-z-]+\.png)$/.test(url.pathname === '/' ? '/index.html' : url.pathname)) {
      res.writeHead(404); res.end(); return;
    }
    let data = await readFile(file);
    if (file === path.join(root, 'js/main.js')) {
      data = data.toString().replace('createApiClient();', "createApiClient({ endpoint: '/__mock' });");
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
}).listen(8765, '127.0.0.1', () => console.log('Synthetic UI: http://127.0.0.1:8765'));
