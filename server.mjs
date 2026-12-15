import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncTftData } from './scripts/sync-tft-data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || '0.0.0.0';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MANUAL_SYNC_COOLDOWN_MS = 10 * 60 * 1000;
let lastManualSyncAt = 0;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

let syncingPromise = null;

async function runSyncSafe(reason = 'manual') {
  if (syncingPromise) return syncingPromise;
  console.log(`[Server] Triggering OP.GG TFT sync (${reason})...`);
  syncingPromise = syncTftData()
    .finally(() => {
      syncingPromise = null;
    });
  return syncingPromise;
}

async function checkDailyAutoUpdate() {
  try {
    const raw = await fs.readFile(path.join(DATA_DIR, 'tft-data.json'), 'utf8');
    const data = JSON.parse(raw);
    const syncedAt = Date.parse(data?.meta?.syncedAt || '');
    if (!syncedAt || Date.now() - syncedAt >= ONE_DAY_MS) {
      await runSyncSafe('daily-auto-24h');
    }
  } catch {
    await runSyncSafe('initial-seed');
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/api/health') {
    try {
      const raw = await fs.readFile(path.join(DATA_DIR, 'tft-data.json'), 'utf8');
      const data = JSON.parse(raw);
      sendJson(res, 200, {
        ok: true,
        set: data?.meta?.set ?? null,
        patch: data?.meta?.patch ?? null,
        syncedAt: data?.meta?.syncedAt ?? null
      });
    } catch {
      sendJson(res, 200, { ok: true, seeded: false });
    }
    return;
  }

  if (req.method === 'GET' && urlPath === '/api/data') {
    try {
      const raw = await fs.readFile(path.join(DATA_DIR, 'tft-data.json'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(raw);
    } catch {
      sendJson(res, 404, { error: '尚未建立戰棋資料庫，請先執行同步。' });
    }
    return;
  }

  if (req.method === 'GET' && urlPath === '/api/history') {
    try {
      const raw = await fs.readFile(path.join(DATA_DIR, 'update-history.json'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(raw);
    } catch {
      sendJson(res, 200, []);
    }
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/sync') {
    const elapsed = Date.now() - lastManualSyncAt;
    if (lastManualSyncAt && elapsed < MANUAL_SYNC_COOLDOWN_MS) {
      const remainMin = Math.ceil((MANUAL_SYNC_COOLDOWN_MS - elapsed) / 60000);
      sendJson(res, 429, {
        ok: false,
        cooldown: true,
        error: `剛才已同步過 OP.GG 資料，請於約 ${remainMin} 分鐘後再試。`
      });
      return;
    }
    try {
      const meta = await runSyncSafe('api-manual');
      lastManualSyncAt = Date.now();
      sendJson(res, 200, { ok: true, meta });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err?.message || '同步失敗' });
    }
    return;
  }

  // Static files
  const safePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, safePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const content = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  } catch {
    // Fallback to index.html
    try {
      const indexHtml = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(indexHtml);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`TFT Meta Builder running at http://${HOST}:${PORT}`);
  checkDailyAutoUpdate().catch(err => console.error('[AutoSync] Error:', err));
  setInterval(() => {
    checkDailyAutoUpdate().catch(err => console.error('[AutoSync] Error:', err));
  }, 30 * 60 * 1000);
});
