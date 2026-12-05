/**
 * Petit serveur de fichiers en LECTURE SEULE, pour servir le template de référence aux captures.
 *
 * Usage : node e2e/support/static-server.mjs <dossier> <port>
 * Comme un hébergement statique : `/notre-hotel/` sert `notre-hotel/index.html`, `/notre-hotel`
 * redirige vers `/notre-hotel/`, et une adresse inconnue renvoie `404.html` avec le statut 404.
 * Aucun fichier n'est jamais écrit.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const port = Number(process.argv[3] ?? 5500);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function send(response, status, file) {
  response.writeHead(status, {
    'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const path = normalize(join(root, decodeURIComponent(url.pathname)));
  if (path !== root && !path.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }
  if (existsSync(path) && statSync(path).isDirectory()) {
    if (!url.pathname.endsWith('/')) {
      response.writeHead(301, { location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    const index = join(path, 'index.html');
    if (existsSync(index)) {
      send(response, 200, index);
      return;
    }
  } else if (existsSync(path)) {
    send(response, 200, path);
    return;
  }
  const notFound = join(root, '404.html');
  if (existsSync(notFound)) {
    send(response, 404, notFound);
  } else {
    response.writeHead(404).end();
  }
});

server.listen(port, () => console.log(`Template served (read-only) on http://localhost:${port}`));
