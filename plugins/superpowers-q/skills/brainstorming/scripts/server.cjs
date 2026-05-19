const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const path = require('path');

// ========== WebSocket Protocol (RFC 6455) ==========

const OPCODES = { TEXT: 0x01, CLOSE: 0x08, PING: 0x09, PONG: 0x0A };
const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function computeAcceptKey(clientKey) {
  return crypto.createHash('sha1').update(clientKey + WS_MAGIC).digest('base64');
}

function encodeFrame(opcode, payload) {
  const fin = 0x80;
  const len = payload.length;
  let header;

  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = fin | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = fin | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = fin | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

function decodeFrame(buffer) {
  if (buffer.length < 2) return null;

  const secondByte = buffer[1];
  const opcode = buffer[0] & 0x0F;
  const masked = (secondByte & 0x80) !== 0;
  let payloadLen = secondByte & 0x7F;
  let offset = 2;

  if (!masked) throw new Error('Client frames must be masked');

  if (payloadLen === 126) {
    if (buffer.length < 4) return null;
    payloadLen = buffer.readUInt16BE(2);
    offset = 4;
  } else if (payloadLen === 127) {
    if (buffer.length < 10) return null;
    payloadLen = Number(buffer.readBigUInt64BE(2));
    offset = 10;
  }

  const maskOffset = offset;
  const dataOffset = offset + 4;
  const totalLen = dataOffset + payloadLen;
  if (buffer.length < totalLen) return null;

  const mask = buffer.slice(maskOffset, dataOffset);
  const data = Buffer.alloc(payloadLen);
  for (let i = 0; i < payloadLen; i++) {
    data[i] = buffer[dataOffset + i] ^ mask[i % 4];
  }

  return { opcode, payload: data, bytesConsumed: totalLen };
}

// ========== Configuration ==========

const PORT = process.env.BRAINSTORM_PORT || (49152 + Math.floor(Math.random() * 16383));
const HOST = process.env.BRAINSTORM_HOST || '127.0.0.1';
const URL_HOST = process.env.BRAINSTORM_URL_HOST || (HOST === '127.0.0.1' ? 'localhost' : HOST);
const SESSION_DIR = process.env.BRAINSTORM_DIR || '/tmp/brainstorm';
const CONTENT_DIR = path.join(SESSION_DIR, 'content');
const STATE_DIR = path.join(SESSION_DIR, 'state');
let ownerPid = process.env.BRAINSTORM_OWNER_PID ? Number(process.env.BRAINSTORM_OWNER_PID) : null;
const MAX_SCREENS = process.env.BRAINSTORM_MAX_SCREENS ? Number(process.env.BRAINSTORM_MAX_SCREENS) : 0; // 0 = unlimited
const IDLE_TIMEOUT_MS = process.env.BRAINSTORM_IDLE_TIMEOUT
  ? Number(process.env.BRAINSTORM_IDLE_TIMEOUT) * 1000
  : 30 * 60 * 1000; // default 30 minutes

// ── Unified server: shell + agents ──
const SUPERPOWERS_DIR = path.join(require('os').homedir(), '.superpowers');
const SHELL_PATH = path.join(SUPERPOWERS_DIR, 'shell.html');
const AGENTS_CONTENT_DIR = path.join(SUPERPOWERS_DIR, 'agents', 'content');
const AGENTS_STATE_DIR = path.join(SUPERPOWERS_DIR, 'agents', 'state');

const MIME_TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml'
};

// ========== Templates and Constants ==========

const WAITING_PAGE = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Brainstorm Companion</title>
<style>body { font-family: system-ui, sans-serif; padding: 2rem; max-width: 800px; margin: 0 auto; }
h1 { color: #333; } p { color: #666; }</style>
</head>
<body><h1>Brainstorm Companion</h1>
<p>Waiting for the agent to push a screen...</p></body></html>`;

const frameTemplate = fs.readFileSync(path.join(__dirname, 'frame-template.html'), 'utf-8');
const helperJsPath = path.join(__dirname, 'helper.js');

function getHelperInjection() {
  return '<script>\n' + fs.readFileSync(helperJsPath, 'utf-8') + '\n</script>';
}

// ========== Helper Functions ==========

function isFullDocument(html) {
  const trimmed = html.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html');
}

function wrapInFrame(content) {
  return frameTemplate.replace('<!-- CONTENT -->', content);
}

function getOrderedScreens() {
  return fs.readdirSync(CONTENT_DIR)
    .filter(f => f.endsWith('.html'))
    .map(f => {
      const fp = path.join(CONTENT_DIR, f);
      return { path: fp, mtime: fs.statSync(fp).mtime.getTime() };
    })
    .sort((a, b) => a.mtime - b.mtime); // oldest first, index 0 = first page
}

function getNewestScreen() {
  const files = getOrderedScreens();
  return files.length > 0 ? files[files.length - 1].path : null;
}

function preparePageHtml(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  let html = isFullDocument(raw) ? raw : wrapInFrame(raw);
  const injection = getHelperInjection();
  if (html.includes('</body>')) {
    html = html.replace('</body>', injection + '\n</body>');
  } else {
    html += injection;
  }
  return html;
}

function pruneOldScreens() {
  if (MAX_SCREENS <= 0) return;
  const screens = getOrderedScreens();
  while (screens.length > MAX_SCREENS) {
    const oldest = screens.shift();
    try { fs.unlinkSync(oldest.path); } catch (e) { /* ignore */ }
  }
}

function getScreenAtIndex(index) {
  const screens = getOrderedScreens();
  if (screens.length === 0) return null;
  const clamped = Math.max(0, Math.min(index, screens.length - 1));
  return { index: clamped, total: screens.length, path: screens[clamped].path };
}

// ========== Basic Auth ==========

const AUTH_USER = process.env.BRAINSTORM_AUTH_USER || 'admin';
const AUTH_PASS = process.env.BRAINSTORM_AUTH_PASS || '123@com';
const AUTH_ENABLED = process.env.BRAINSTORM_AUTH_ENABLED !== 'false'; // enabled by default

function checkAuth(req, res) {
  if (!AUTH_ENABLED) return true;
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.writeHead(401, {
      'WWW-Authenticate': 'Basic realm="Brainstorm Companion"',
      'Content-Type': 'text/plain'
    });
    res.end('Authentication required');
    return false;
  }
  const decoded = Buffer.from(authHeader.slice(6), 'base64').toString();
  const [user, ...passParts] = decoded.split(':');
  const pass = passParts.join(':'); // password may contain ':'
  if (user === AUTH_USER && pass === AUTH_PASS) return true;
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="Brainstorm Companion"',
    'Content-Type': 'text/plain'
  });
  res.end('Invalid credentials');
  return false;
}

// ========== HTTP Request Handler ==========

function handleRequest(req, res) {
  touchActivity();
  if (!checkAuth(req, res)) return;
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }

  const p = req.url.split('?')[0]; // pathname without query string

  // ── Root: shell page (unified navigation) ──
  if (p === '/') {
    if (fs.existsSync(SHELL_PATH)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(SHELL_PATH));
      return;
    }
    // Fallback to brainstorm if no shell
    return serveBrainstormRoot(res);
  }

  // ── Brainstorm routes (/brainstorm/* + legacy /files/*) ──
  if (p === '/brainstorm' || p === '/brainstorm/') {
    return serveBrainstormRoot(res);
  }
  if (p.startsWith('/brainstorm/files/') || p.startsWith('/files/')) {
    const fileName = p.startsWith('/brainstorm/files/') ? p.slice(18) : p.slice(7);
    const filePath = path.join(CONTENT_DIR, path.basename(fileName));
    if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(fs.readFileSync(filePath));
    return;
  }

  // ── Agent dashboard routes (/agents/*) ──
  if (p === '/agents/api/state') {
    return serveAgentState(res);
  }
  if (p === '/agents' || p === '/agents/') {
    return serveAgentStatic('index.html', res);
  }
  if (p.startsWith('/agents/')) {
    return serveAgentStatic(p.slice(8), res);
  }

  res.writeHead(404);
  res.end('Not found');
}

function serveBrainstormRoot(res) {
  const screenFile = getNewestScreen();
  const html = screenFile ? preparePageHtml(screenFile) : WAITING_PAGE;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function serveAgentState(res) {
  const runs = [];
  if (fs.existsSync(AGENTS_STATE_DIR)) {
    const files = fs.readdirSync(AGENTS_STATE_DIR).filter(f => f.endsWith('.json')).sort();
    for (const f of files) {
      try { runs.push(JSON.parse(fs.readFileSync(path.join(AGENTS_STATE_DIR, f), 'utf-8'))); }
      catch (e) { /* skip malformed */ }
    }
  }
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify({ runs }));
}

function serveAgentStatic(relPath, res) {
  const filePath = path.join(AGENTS_CONTENT_DIR, path.basename(relPath));
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  res.end(fs.readFileSync(filePath));
}

// ========== WebSocket Connection Handling ==========

const clients = new Set();

function handleUpgrade(req, socket) {
  // Note: browsers don't send Basic Auth headers on WebSocket upgrade.
  // HTTP auth on page load is sufficient — if user loaded the page, they authenticated.
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }

  const accept = computeAcceptKey(key);
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );

  let buffer = Buffer.alloc(0);
  clients.add(socket);

  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length > 0) {
      let result;
      try {
        result = decodeFrame(buffer);
      } catch (e) {
        socket.end(encodeFrame(OPCODES.CLOSE, Buffer.alloc(0)));
        clients.delete(socket);
        return;
      }
      if (!result) break;
      buffer = buffer.slice(result.bytesConsumed);

      switch (result.opcode) {
        case OPCODES.TEXT:
          handleMessage(result.payload.toString(), socket);
          break;
        case OPCODES.CLOSE:
          socket.end(encodeFrame(OPCODES.CLOSE, Buffer.alloc(0)));
          clients.delete(socket);
          return;
        case OPCODES.PING:
          socket.write(encodeFrame(OPCODES.PONG, result.payload));
          break;
        case OPCODES.PONG:
          break;
        default: {
          const closeBuf = Buffer.alloc(2);
          closeBuf.writeUInt16BE(1003);
          socket.end(encodeFrame(OPCODES.CLOSE, closeBuf));
          clients.delete(socket);
          return;
        }
      }
    }
  });

  socket.on('close', () => clients.delete(socket));
  socket.on('error', () => clients.delete(socket));
}

function handleMessage(text, senderSocket) {
  let event;
  try {
    event = JSON.parse(text);
  } catch (e) {
    console.error('Failed to parse WebSocket message:', e.message);
    return;
  }
  touchActivity();

  if (event.type === 'navigate') {
    handleNavigate(event, senderSocket);
    return;
  }
  if (event.type === 'nav-info') {
    // Client requests current page count info
    const screens = getOrderedScreens();
    sendToSocket(senderSocket, {
      type: 'nav-info',
      total: screens.length,
      index: screens.length - 1 // default to newest
    });
    return;
  }

  console.log(JSON.stringify({ source: 'user-event', ...event }));
  if (event.choice) {
    const eventsFile = path.join(STATE_DIR, 'events');
    fs.appendFileSync(eventsFile, JSON.stringify(event) + '\n');
  }
}

function handleNavigate(event, socket) {
  const screens = getOrderedScreens();
  if (screens.length === 0) return;

  let targetIndex;
  if (event.direction === 'prev') {
    targetIndex = (event.currentIndex != null ? event.currentIndex : screens.length - 1) - 1;
  } else if (event.direction === 'next') {
    targetIndex = (event.currentIndex != null ? event.currentIndex : screens.length - 1) + 1;
  } else if (event.index != null) {
    targetIndex = event.index;
  } else {
    return;
  }

  targetIndex = Math.max(0, Math.min(targetIndex, screens.length - 1));
  const screen = screens[targetIndex];
  const raw = fs.readFileSync(screen.path, 'utf-8');
  const html = isFullDocument(raw) ? raw : wrapInFrame(raw);

  sendToSocket(socket, {
    type: 'nav-page',
    html: html,
    index: targetIndex,
    total: screens.length
  });
}

function sendToSocket(socket, msg) {
  const frame = encodeFrame(OPCODES.TEXT, Buffer.from(JSON.stringify(msg)));
  try { socket.write(frame); } catch (e) { clients.delete(socket); }
}

function broadcast(msg) {
  const frame = encodeFrame(OPCODES.TEXT, Buffer.from(JSON.stringify(msg)));
  for (const socket of clients) {
    try { socket.write(frame); } catch (e) { clients.delete(socket); }
  }
}

// ========== Activity Tracking ==========

let lastActivity = Date.now();

function touchActivity() {
  lastActivity = Date.now();
}

// ========== File Watching ==========

const debounceTimers = new Map();

// ========== Server Startup ==========

function startServer() {
  if (!fs.existsSync(CONTENT_DIR)) fs.mkdirSync(CONTENT_DIR, { recursive: true });
  if (!fs.existsSync(STATE_DIR)) fs.mkdirSync(STATE_DIR, { recursive: true });

  // Track known files to distinguish new screens from updates.
  // macOS fs.watch reports 'rename' for both new files and overwrites,
  // so we can't rely on eventType alone.
  const knownFiles = new Set(
    fs.readdirSync(CONTENT_DIR).filter(f => f.endsWith('.html'))
  );

  // Prune on startup in case leftover files exceed limit
  pruneOldScreens();

  const server = http.createServer(handleRequest);
  server.on('upgrade', handleUpgrade);

  const watcher = fs.watch(CONTENT_DIR, (eventType, filename) => {
    if (!filename || !filename.endsWith('.html')) return;

    if (debounceTimers.has(filename)) clearTimeout(debounceTimers.get(filename));
    debounceTimers.set(filename, setTimeout(() => {
      debounceTimers.delete(filename);
      const filePath = path.join(CONTENT_DIR, filename);

      if (!fs.existsSync(filePath)) return; // file was deleted
      touchActivity();

      if (!knownFiles.has(filename)) {
        knownFiles.add(filename);
        const eventsFile = path.join(STATE_DIR, 'events');
        if (fs.existsSync(eventsFile)) fs.unlinkSync(eventsFile);
        console.log(JSON.stringify({ type: 'screen-added', file: filePath }));
        pruneOldScreens();
      } else {
        console.log(JSON.stringify({ type: 'screen-updated', file: filePath }));
      }

      const screens = getOrderedScreens();
      broadcast({ type: 'reload', total: screens.length });
    }, 100));
  });
  watcher.on('error', (err) => console.error('fs.watch error:', err.message));

  function shutdown(reason) {
    console.log(JSON.stringify({ type: 'server-stopped', reason }));
    const infoFile = path.join(STATE_DIR, 'server-info');
    if (fs.existsSync(infoFile)) fs.unlinkSync(infoFile);
    fs.writeFileSync(
      path.join(STATE_DIR, 'server-stopped'),
      JSON.stringify({ reason, timestamp: Date.now() }) + '\n'
    );
    watcher.close();
    clearInterval(lifecycleCheck);
    server.close(() => process.exit(0));
  }

  function ownerAlive() {
    if (!ownerPid) return true;
    try { process.kill(ownerPid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
  }

  // Check every 60s: exit if owner process died or idle for 30 minutes
  const lifecycleCheck = setInterval(() => {
    if (!ownerAlive()) shutdown('owner process exited');
    else if (Date.now() - lastActivity > IDLE_TIMEOUT_MS) shutdown('idle timeout');
  }, 60 * 1000);
  lifecycleCheck.unref();

  // Validate owner PID at startup. If it's already dead, the PID resolution
  // was wrong (common on WSL, Tailscale SSH, and cross-user scenarios).
  // Disable monitoring and rely on the idle timeout instead.
  if (ownerPid) {
    try { process.kill(ownerPid, 0); }
    catch (e) {
      if (e.code !== 'EPERM') {
        console.log(JSON.stringify({ type: 'owner-pid-invalid', pid: ownerPid, reason: 'dead at startup' }));
        ownerPid = null;
      }
    }
  }

  server.listen(PORT, HOST, () => {
    const info = JSON.stringify({
      type: 'server-started', port: Number(PORT), host: HOST,
      url_host: URL_HOST, url: 'http://' + URL_HOST + ':' + PORT,
      screen_dir: CONTENT_DIR, state_dir: STATE_DIR
    });
    console.log(info);
    fs.writeFileSync(path.join(STATE_DIR, 'server-info'), info + '\n');
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { computeAcceptKey, encodeFrame, decodeFrame, OPCODES };
