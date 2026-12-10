import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import compression from 'compression';
import express from 'express';
import { join } from 'node:path';
import {
  NO_CACHE,
  dropConditionalHeaders,
  setHtmlCacheHeaders,
  staticCacheControl,
} from './server/cache-headers';
import { serverEnvironment } from './server/server-environment';
import { legacyRedirects, trailingSlashRedirect } from './server/redirects';
import { runtimeConfigRoute } from './server/runtime-config.route';
import { CSP_NONCE_LOCAL, injectNonce, securityHeaders } from './server/security-headers';
import { robotsRoute, sitemapRoute } from './server/seo-files';
import { injectSiteUrl } from './server/site-url';

/**
 * Serveur du site (Express) : en-têtes de sécurité, compression, redirections, fichiers du site,
 * fichiers produits à la demande (/config.json, robots.txt, sitemap.xml), puis rendu Angular.
 * Configuration : fichier .env et variables du terminal, lus et vérifiés au démarrage
 * (src/server/server-environment.ts) ; le serveur refuse de démarrer s'il manque une variable.
 */
const env = serverEnvironment;
const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine({ allowedHosts: [...env.allowedHosts] });

app.disable('x-powered-by');
app.use(compression());
app.use(securityHeaders(env));
app.use(legacyRedirects);
app.use(trailingSlashRedirect);

app.get('/config.json', runtimeConfigRoute(env));
app.get('/robots.txt', robotsRoute(env));
app.get('/sitemap.xml', sitemapRoute(env));

/** Fichiers de la construction (scripts, styles, /assets/…). Les pages HTML passent par Angular. */
const serveStatic = express.static(browserDistFolder, {
  index: false,
  redirect: false,
  setHeaders: (response) => {
    response.setHeader('Cache-Control', staticCacheControl(response.req.path));
  },
});
app.use((request, response, next) => {
  if (request.path.endsWith('.html')) {
    next();
    return;
  }
  serveStatic(request, response, next);
});

/**
 * Rendu Angular (pages rendues à la demande ou pré-rendues, 404, 503) : nonce CSP de la requête,
 * adresse publique du site (SITE_URL) à la place du marqueur. Une page n'est jamais gardée par le
 * navigateur ni revalidée en 304 (son nonce change à chaque réponse) ; le cache de 60 s des appels à
 * l'API, côté serveur, n'en dépend pas.
 */
app.use((request, response, next) => {
  dropConditionalHeaders(request.headers);
  angularApp
    .handle(request)
    .then(async (rendered) => {
      if (!rendered) {
        next();
        return;
      }
      const isHtml = rendered.headers.get('Content-Type')?.startsWith('text/html') ?? false;
      if (isHtml) {
        setHtmlCacheHeaders(rendered.headers);
      } else if (!rendered.headers.has('Cache-Control')) {
        rendered.headers.set('Cache-Control', NO_CACHE);
      }
      if (!isHtml || !rendered.body) {
        await writeResponseToNodeResponse(rendered, response);
        return;
      }
      const nonce = response.locals[CSP_NONCE_LOCAL] as string;
      const html = injectSiteUrl(injectNonce(await rendered.text(), nonce), env.siteUrl);
      await writeResponseToNodeResponse(
        new Response(html, { status: rendered.status, headers: rendered.headers }),
        response,
      );
    })
    .catch(next);
});

/**
 * Démarrage quand ce fichier est lancé directement (`node dist/rysara-front/server/server.mjs`) ou
 * par PM2.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  app.listen(env.port, (error) => {
    if (error) {
      throw error;
    }
    console.log(
      `Node Express server listening on port ${env.port} (site ${env.siteUrl}, API ${env.apiUrl})`,
    );
  });
}

/** Point d'entrée utilisé par Angular CLI (serveur de développement, construction). */
export const reqHandler = createNodeRequestHandler(app);
