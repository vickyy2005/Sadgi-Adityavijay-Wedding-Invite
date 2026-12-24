const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const SEED_FILE = path.join(process.cwd(), 'data', 'wishes.json');
const RUNTIME_FILE = path.join(os.tmpdir(), 'sadgi-aditya-wishes.json');
let memoryWishes = null;

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

function loadWishes() {
  if (Array.isArray(memoryWishes)) {
    return memoryWishes;
  }
  for (const filePath of [RUNTIME_FILE, SEED_FILE]) {
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.wishes)) {
        memoryWishes = parsed.wishes;
        return memoryWishes;
      }
    } catch {
      // Ignore missing/unreadable files and fall back cleanly.
    }
  }
  memoryWishes = [];
  return memoryWishes;
}

function saveWishes(wishes) {
  memoryWishes = wishes;
  try {
    fs.writeFileSync(RUNTIME_FILE, JSON.stringify({ wishes }, null, 2), 'utf8');
  } catch {
    // Keep warm in-memory state if temp storage is unavailable.
  }
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    return Promise.resolve(JSON.parse(req.body || '{}'));
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 16 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    return sendJson(res, 200, { wishes: loadWishes() });
  }

  if (req.method === 'POST') {
    let data;
    try {
      data = await readBody(req);
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid JSON payload.' });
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
    const wishes = [wish, ...loadWishes()];
    saveWishes(wishes);
    return sendJson(res, 201, { wish });
  }

  res.statusCode = 405;
  res.setHeader('Allow', 'GET, POST');
  res.end();
};
