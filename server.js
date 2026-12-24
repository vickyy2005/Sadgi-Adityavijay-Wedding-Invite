const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = __dirname;
const WISHES_FILE = path.join(ROOT_DIR, 'data', 'wishes.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readWishes() {
  try {
    const raw = fs.readFileSync(WISHES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.wishes) ? parsed.wishes : [];
  } catch {
    return [];
  }
}

function writeWishes(wishes) {
  fs.mkdirSync(path.dirname(WISHES_FILE), { recursive: true });
  fs.writeFileSync(WISHES_FILE, JSON.stringify({ wishes }, null, 2), 'utf8');
}

function handleApiWishes(req, res) {
  if (req.method === 'GET') {
    return sendJson(res, 200, { wishes: readWishes() });
  }

  if (req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 16 * 1024) {
        req.destroy();
      }
    });
    req.on('end', () => {
      let data;
      try {
        data = JSON.parse(body || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON payload.' });
      }
      const name = typeof data.name === 'string' ? data.name.trim() : '';
      const message = typeof data.message === 'string' ? data.message.trim() : '';
      if (!name || !message) {
        return sendJson(res, 400, { error: 'Name and message are required.' });
      }
      if (name.length > 100 || message.length > 200) {
        return sendJson(res, 400, { error: 'Name or message exceeds character limit.' });
      }
      const wish = {
        id: crypto.randomUUID(),
        name,
        message,
        created_at: Date.now(),
      };
      const wishes = [wish, ...readWishes()];
      writeWishes(wishes);
      return sendJson(res, 201, { wish });
    });
    return;
  }

  res.writeHead(405, { Allow: 'GET, POST' });
  res.end();
}

function serveStatic(req, res, pathname) {
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, relPath);

  if (fullPath !== ROOT_DIR && !fullPath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // Do not expose server source or local wishes storage as static web routes.
  if (
    relPath === 'server.js' ||
    relPath === 'package.json' ||
    relPath.startsWith('data' + path.sep) ||
    relPath.startsWith('data/')
  ) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const range = req.headers.range;

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': contentType,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
      });
      fs.createReadStream(fullPath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/wishes') {
    return handleApiWishes(req, res);
  }
  return serveStatic(req, res, decodeURIComponent(url.pathname));
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
