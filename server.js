const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const leadDir = path.join(root, 'data', 'leads');
fs.mkdirSync(leadDir, { recursive: true });
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function parseMultipart(req, callback) {
  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size <= 12 * 1024 * 1024) chunks.push(chunk);
  });
  req.on('end', () => {
    if (size > 12 * 1024 * 1024) return callback(new Error('payload too large'));
    const buffer = Buffer.concat(chunks);
    const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(req.headers['content-type'] || '');
    if (!match) return callback(new Error('multipart body required'));
    const boundary = Buffer.from(`--${match[1] || match[2]}`);
    const fields = {};
    let file;
    let cursor = 0;
    while (cursor < buffer.length) {
      const start = buffer.indexOf(boundary, cursor);
      if (start < 0) break;
      const headerStart = start + boundary.length + 2;
      const headerEnd = buffer.indexOf(Buffer.from('\r\n\r\n'), headerStart);
      if (headerEnd < 0) break;
      const bodyStart = headerEnd + 4;
      const bodyEnd = buffer.indexOf(boundary, bodyStart) - 2;
      const headers = buffer.subarray(headerStart, headerEnd).toString();
      const disposition = /name="([^"]+)"(?:; filename="([^"]*)")?/i.exec(headers);
      if (disposition) {
        const name = disposition[1];
        const content = buffer.subarray(bodyStart, bodyEnd);
        if (disposition[2] !== undefined) {
          if (name === 'planFile' && disposition[2]) file = { name: disposition[2], content };
        } else fields[name] = content.toString().trim();
      }
      cursor = bodyStart + Math.max(0, bodyEnd - bodyStart);
    }
    callback(null, { fields, file });
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/leads') {
    return parseMultipart(req, (error, payload) => {
      if (error) return send(res, 400, JSON.stringify({ error: error.message }), { 'Content-Type': 'application/json' });
      if (!payload.fields.name || !payload.fields.contact || !payload.fields.package) return send(res, 422, JSON.stringify({ error: 'name, contact and package are required' }), { 'Content-Type': 'application/json' });
      const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`;
      const lead = { id, createdAt: new Date().toISOString(), ...payload.fields, file: payload.file?.name || null };
      fs.writeFileSync(path.join(leadDir, `${id}.json`), JSON.stringify(lead, null, 2));
      if (payload.file?.content?.length) fs.writeFileSync(path.join(leadDir, `${id}-${path.basename(payload.file.name)}`), payload.file.content);
      return send(res, 201, JSON.stringify({ id }), { 'Content-Type': 'application/json' });
    });
  }
  const requested = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  if (!/^\/(?:index\.html|app\.js|viewer\.js|styles\.css|public\/(?:assets|vendor)\/[\w./-]+)$/.test(requested) || requested.split('/').includes('..')) return send(res, 404, 'Not found');
  const file = path.resolve(root, `.${requested}`);
  const relative = path.relative(root, file);
  if (relative.startsWith('..') || path.isAbsolute(relative) || relative.startsWith(`data${path.sep}`) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'Not found');
  send(res, 200, fs.readFileSync(file), { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
});

server.listen(port, '127.0.0.1', () => console.log(`即筑 1.0 running at http://127.0.0.1:${port}`));
