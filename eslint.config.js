// @ts-check
/**
 * Configuration ESLint du site public (flat config).
 *
 * Règles propres au projet, en plus des recommandations ESLint, typescript-eslint et angular-eslint :
 * - préfixe `ry` pour les sélecteurs de composants et de directives ;
 * - chaque composant a ses trois fichiers (.ts, .html, .css) : ni template, ni style en ligne ;
 * - l'encapsulation des styles ne peut pas être désactivée (ViewEncapsulation.None interdit) ;
 * - suffixes de classe `Component` et `Directive` ;
 * - frontières entre dossiers (core, shared, layout, pages), voir `layerBoundaries` plus bas ;
 * - `process.env` réservé au code serveur (le code du navigateur est public) ;
 * - eslint-config-prettier en dernier : la mise en forme est laissée à Prettier.
 */
const path = require('node:path');
const eslint = require('@eslint/js');
const { defineConfig, globalIgnores } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const prettier = require('eslint-config-prettier/flat');

/** Dossier racine de l'application, à partir duquel on lit le dossier (la « couche ») d'un fichier. */
const APP_ROOT = path.join(__dirname, 'src', 'app');

/**
 * Couche d'un fichier : `core`, `shared`, `layout` ou `pages` (avec le nom de la page),
 * ou `null` pour les fichiers de la racine de l'application (app.component, app.config, routes…).
 * @param {string} file chemin absolu
 * @returns {{ layer: string, page?: string } | null}
 */
function layerOf(file) {
  const relative = path.relative(APP_ROOT, file);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  const [layer, page] = relative.split(path.sep);
  if (!['core', 'shared', 'layout', 'pages'].includes(layer)) {
    return null;
  }
  return layer === 'pages' ? { layer, page } : { layer };
}

/** Couches que chaque couche n'a pas le droit d'importer. */
const FORBIDDEN_LAYERS = {
  core: ['shared', 'layout', 'pages'],
  shared: ['layout', 'pages'],
  layout: ['pages'],
  pages: ['layout'],
};

/**
 * Règle locale « ry/layer-boundaries » : vérifie le sens des dépendances entre dossiers.
 * - core n'importe ni shared, ni layout, ni pages ;
 * - shared n'importe ni layout, ni pages ;
 * - layout n'importe pas pages ;
 * - une page n'importe ni layout, ni une autre page (ce qui est commun va dans shared ou core).
 * Seuls les imports relatifs (./ et ../) sont résolus : le projet n'a pas d'alias de chemins.
 * @type {import('eslint').Rule.RuleModule}
 */
const layerBoundaries = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Enforce the dependency direction between core, shared, layout and pages.',
    },
    schema: [],
    messages: {
      forbiddenLayer: '"{{from}}" must not import from "{{to}}".',
      otherPage:
        'A page must not import another page ("{{to}}"): move shared code to shared/ or core/.',
    },
  },
  create(context) {
    const source = layerOf(context.filename);
    if (!source) {
      return {};
    }

    /** @param {import('estree').Node & { source?: any }} node */
    function check(node) {
      const value = node.source && node.source.value;
      if (typeof value !== 'string' || !value.startsWith('.')) {
        return;
      }
      const target = layerOf(path.resolve(path.dirname(context.filename), value));
      if (!target) {
        return;
      }
      if (FORBIDDEN_LAYERS[source.layer].includes(target.layer)) {
        context.report({
          node: node.source,
          messageId: 'forbiddenLayer',
          data: { from: source.layer, to: target.layer },
        });
      } else if (
        source.layer === 'pages' &&
        target.layer === 'pages' &&
        source.page !== target.page
      ) {
        context.report({ node: node.source, messageId: 'otherPage', data: { to: target.page } });
      }
    }

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

module.exports = defineConfig([
  globalIgnores(['dist/', '.angular/', 'coverage/', 'node_modules/']),
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    plugins: {
      ry: { rules: { 'layer-boundaries': layerBoundaries } },
    },
    rules: {
      // Préfixe `ry`. Les composants peuvent être des éléments (<ry-root>) ou des attributs posés
      // sur l'élément racine du template (article[ry-room-card]) pour garder le DOM du template.
      '@angular-eslint/component-selector': [
        'error',
        { type: ['element', 'attribute'], prefix: 'ry', style: 'kebab-case' },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'ry', style: 'camelCase' },
      ],
      // Trois fichiers par composant : aucun template, style ni animation en ligne.
      '@angular-eslint/component-max-inline-declarations': [
        'error',
        { template: 0, styles: 0, animations: 0 },
      ],
      // Le template et la feuille de style sont obligatoires (même si la feuille est vide).
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "Decorator > CallExpression[callee.name='Component'] > ObjectExpression:not(:has(> Property[key.name='templateUrl']))",
          message: 'Each component must have its own template file (templateUrl).',
        },
        {
          selector:
            "Decorator > CallExpression[callee.name='Component'] > ObjectExpression:not(:has(> Property[key.name='styleUrl']))",
          message: 'Each component must have its own stylesheet file (styleUrl).',
        },
      ],
      '@angular-eslint/use-component-view-encapsulation': 'error',
      '@angular-eslint/component-class-suffix': 'error',
      '@angular-eslint/directive-class-suffix': 'error',
      '@angular-eslint/relative-url-prefix': 'error',
      'ry/layer-boundaries': 'error',
    },
  },
  {
    // Tests unitaires : les petits composants hôtes déclarés dans un test gardent leur template en
    // ligne (ils ne sont jamais livrés).
    files: ['src/**/*.spec.ts'],
    rules: {
      '@angular-eslint/component-max-inline-declarations': 'off',
      '@angular-eslint/component-class-suffix': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    // Le code exécuté dans le navigateur est public : aucune variable d'environnement n'y est lue.
    files: ['src/**/*.ts'],
    ignores: ['src/server.ts', 'src/**/*.server.ts', 'src/server/**'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message:
            'process.env is only allowed in server code (src/server.ts, *.server.ts, src/server/).',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
  prettier,
]);
