// Statický server pre robota (bez závislostí): servuje koreň repozitára na 127.0.0.1 a voľnom porte.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
};

// live = nastavenia, ktoré smie scenár meniť za behu (aktualizácia): cacheControl, rewrite(cesta, obsah, live)
// na podstrčenie novej verzie, fail(cesta) → odpoveď 500. hits = cesty, ktoré skončili 500.
// root = iný priečinok za behu (prechod medzi verziami na tej istej adrese), hold(cesta) → sľub, na ktorý sa
// s odpoveďou čaká, drop(cesta) → spojenie sa pretrhne ako pri výpadku siete (dropped = takto skončené cesty).
export async function startServer(root, options = {}) {
  const base = resolve(root);
  const live = { cacheControl: 'no-store', rewrite: null, fail: null, hits: [], root: null, hold: null, drop: null, dropped: [], ...options };
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const gate = live.hold && live.hold(path);
      if (gate) await gate;
      if (live.drop && live.drop(path)) { live.dropped.push(path); req.socket.destroy(); return; }
      const dir = live.root ? resolve(live.root) : base;
      let file = resolve(join(dir, path));
      if (file !== dir && !file.startsWith(dir + sep)) { res.writeHead(403).end(); return; }
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      const name = `/${relative(dir, file).split(sep).join('/')}`;
      if (live.fail && live.fail(name)) { live.hits.push(name); res.writeHead(500).end(); return; }
      let body = await readFile(file);
      if (live.rewrite) body = live.rewrite(name, body, live);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': live.cacheControl });
      res.end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404');
    }
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    live,
    close() { server.closeAllConnections(); server.close(); },
  };
}
