import { EnvironmentError, ServerEnvironment, readServerEnvironment } from './environment';

/**
 * Environnement du serveur, lu une seule fois au chargement de ce module (seul endroit, avec
 * server.ts, où `process.env` est lu) : serveur construit, `ng serve` et pré-rendu de `ng build`.
 *
 * - Le fichier .env du dossier courant (racine du projet, jamais versionné) est lu par le serveur
 *   lui-même. Une variable déjà définie dans le terminal l'emporte sur le .env, comme dans l'API
 *   (captures sur un autre port, CI).
 * - Pas de .env : seules les variables du terminal comptent, et la validation dit ce qui manque.
 * - Environnement invalide : toutes les erreurs sont affichées, puis le processus s'arrête.
 */
function loadServerEnvironment(): ServerEnvironment {
  try {
    process.loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
  try {
    return readServerEnvironment(process.env);
  } catch (error) {
    if (error instanceof EnvironmentError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

export const serverEnvironment: ServerEnvironment = loadServerEnvironment();
