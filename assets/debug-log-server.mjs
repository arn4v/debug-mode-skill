#!/usr/bin/env node
import { createServer } from 'node:http';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

function getArg(name, fallback) {
  const i = process.argv.indexOf(name);
  if (i === -1 || i + 1 >= process.argv.length) return fallback;
  return process.argv[i + 1];
}

const port = Number(getArg('--port', process.env.CODEX_DEBUG_PORT || '3333'));
const logFile = getArg('--log-file', process.env.CODEX_DEBUG_LOG_FILE || '/tmp/codex-debug.jsonl');

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  console.error(`Invalid --port: ${String(port)}`);
  process.exit(1);
}

await mkdir(dirname(logFile), { recursive: true });

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method !== 'POST' || req.url !== '/debug-value') {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
    return;
  }

  let body = '';
  req.on('data', (chunk) => {
    body += String(chunk);
    if (body.length > 1_000_000) {
      req.destroy();
    }
  });

  req.on('end', async () => {
    try {
      let parsed;
      try {
        parsed = JSON.parse(body || '{}');
      } catch {
        parsed = { rawBody: body };
      }

      const line = JSON.stringify({
        ts: new Date().toISOString(),
        payload: parsed,
      });

      await appendFile(logFile, `${line}\n`, 'utf8');
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'write_failed', message: String(err) }));
    }
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`debug-log-server listening on :${port}`);
  console.log(`log_file=${logFile}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
