const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };

http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let filename;
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    filename = path.resolve(__dirname, `.${pathname === '/' ? '/index.html' : pathname}`);
    const relative = path.relative(__dirname, filename);
    if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Outside web root');
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  try {
    const content = await fs.readFile(filename);
    response.writeHead(200, { 'Content-Type': mime[path.extname(filename)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(8787, '0.0.0.0', () => console.log('Registration preview: http://localhost:8787'));
