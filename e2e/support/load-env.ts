/**
 * Lit le .env du site pour Playwright, avec la même règle que le serveur : une variable déjà définie
 * dans le terminal l'emporte. Importé en premier par playwright.config.ts (avant viewports.ts, qui
 * vérifie API_URL). Pas de .env : seules les variables du terminal comptent.
 */
try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
    throw error;
  }
}
