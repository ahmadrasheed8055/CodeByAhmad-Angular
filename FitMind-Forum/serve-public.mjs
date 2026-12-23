// Serves the built site and passes /api on to the ASP.NET API, so one address is enough
// for visitors. Used by start-public.ps1.   node serve-public.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip, gzipSync } from 'node:zlib';

const PORT = Number(process.env.PORT) || 4000;
const ROOT = fileURLToPath(new URL('./dist/fit-mind-forum/browser', import.meta.url));
const API = { host: '127.0.0.1', port: 5177 };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
};
const COMPRESS = /text|javascript|json|svg|ttf/;
const cache = new Map();

const wantsGzip = req => /\bgzip\b/.test(req.headers['accept-encoding'] || '');
const sendJson = (res, status, message) => {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ message }));
};

function proxy(req, res) {
  // The admin panel stays on this computer (http://localhost:4200/admin)
  const path = posix.normalize(decodeURIComponent(req.url.split('?')[0]).replaceAll('\\', '/'));
  if (/^\/api\/admin/i.test(path)) return sendJson(res, 404, 'Not found');

  const headers = {
    ...req.headers,
    host: `localhost:${API.port}`,
    'x-forwarded-host': req.headers.host,
    'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'http',
  };
  delete headers['accept-encoding'];
  const upstream = http.request({ ...API, method: req.method, path: req.url, headers }, reply => {
    const type = reply.headers['content-type'] || '';
    // Error pages of the development server show source code
    if (reply.statusCode >= 500 && !type.includes('json')) {
      reply.resume();
      return sendJson(res, reply.statusCode, 'Something went wrong. Please try again.');
    }
    const out = { ...reply.headers };
    if (type.includes('json') && wantsGzip(req)) {
      delete out['content-length'];
      res.writeHead(reply.statusCode, { ...out, 'content-encoding': 'gzip', vary: 'accept-encoding' });
      reply.pipe(createGzip()).pipe(res);
    } else {
      res.writeHead(reply.statusCode, out);
      reply.pipe(res);
    }
  });
  upstream.on('error', () => sendJson(res, 502, 'The server is starting. Please try again in a moment.'));
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

async function load(path) {
  if (cache.has(path)) return cache.get(path);
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT + sep)) return null;
  const body = await readFile(file).catch(() => null);
  if (!body) return null;
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const entry = { body, type, gzip: COMPRESS.test(type) ? gzipSync(body) : null };
  cache.set(path, entry);
  return entry;
}

http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (/^\/api(\/|$)/i.test(path)) return proxy(req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, 'Not allowed');

    let file = path === '/' ? null : await load(path);
    if (!file && extname(path) && path !== '/') return sendJson(res, 404, 'Not found');
    const isPage = !file;
    file ??= await load('/index.html'); // Angular shows the right page itself
    if (!file) return sendJson(res, 503, 'Run "npx ng build" first.');

    const zip = file.gzip && wantsGzip(req);
    const hashed = /-[A-Z0-9]{8}\.(js|css)$/.test(path);
    res.writeHead(200, {
      'content-type': file.type,
      'content-length': (zip ? file.gzip : file.body).length,
      'cache-control': isPage || path === '/index.html' ? 'no-cache' : hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
      vary: 'accept-encoding',
      ...(zip && { 'content-encoding': 'gzip' }),
    });
    res.end(req.method === 'HEAD' ? undefined : zip ? file.gzip : file.body);
  } catch {
    sendJson(res, 400, 'Bad request');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`FitJoin is ready on http://localhost:${PORT}`));
