/**
 * Extrait les polices du template (encodées en base64 dans assets/fonts.css) vers des fichiers woff2.
 *
 * Usage : node scripts/extract-fonts.mjs [chemin du template]
 * (par défaut ../rysara-template, à côté de ce dépôt). Le template est seulement lu.
 *
 * Résultat : public/assets/fonts/*.woff2 et les deux licences OFL. Les fichiers sont identiques
 * octet pour octet aux polices du template : le rendu ne change pas. La déclaration @font-face
 * correspondante est écrite à la main dans src/styles/fonts.css.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const templateDir = resolve(process.argv[2] ?? join(root, '..', 'rysara-template'));
const source = join(templateDir, 'assets', 'fonts.css');
const outputDir = join(root, 'public', 'assets', 'fonts');

/** Nom du fichier de sortie d'après la famille, le style et la graisse de la règle @font-face. */
function fileNameOf(family, style, weight) {
  const base = family.toLowerCase().replace(/\s+/g, '-');
  if (family === 'Bodoni Moda') {
    // Police variable (400 à 900) : un fichier par style.
    return style === 'italic' ? `${base}-italic.woff2` : `${base}.woff2`;
  }
  return `${base}-${weight}.woff2`;
}

const css = readFileSync(source, 'utf8');
const fontFaces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
if (fontFaces.length === 0) {
  console.error(`No @font-face found in ${source}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
for (const block of fontFaces) {
  const family = block.match(/font-family:\s*'([^']+)'/)?.[1];
  const style = block.match(/font-style:\s*([a-z]+)/)?.[1];
  const weight = block.match(/font-weight:\s*([0-9 ]+)/)?.[1].trim();
  const data = block.match(/url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/)?.[1];
  if (!family || !style || !weight || !data) {
    console.error('Unexpected @font-face block:', block.slice(0, 120));
    process.exit(1);
  }
  const file = fileNameOf(family, style, weight);
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(join(outputDir, file), bytes);
  console.log(`${file}  ${family} ${style} ${weight}  ${bytes.length} bytes`);
}

for (const licence of ['OFL-bodoni-moda.txt', 'OFL-jost.txt']) {
  copyFileSync(join(templateDir, 'assets', 'fonts', licence), join(outputDir, licence));
  console.log(licence);
}
