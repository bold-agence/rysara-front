/**
 * Inventaire du CSS du template : chaque sélecteur de rysara-template/assets/rysara.css est classé,
 * puis le classement est vérifié sur les fichiers du site.
 *
 * Usage : node scripts/css-inventory.mjs [--template <dossier>] [--out <rapport.md>]
 * (template par défaut : ../rysara-template, seulement lu).
 *
 * Catégories :
 * - « déplacé »  : la règle est dans le .css d'un composant (réécrite avec :host / :host-context) ;
 * - « global »   : la règle reste dans src/styles/rysara.css pour de bon (base, typographie, outils,
 *                  classes partagées par plusieurs pages) ;
 * - « à traiter » : la règle est encore dans src/styles/rysara.css, en attendant la PR de sa page ;
 * - « mort »     : aucune page ni aucun script ne l'utilise, elle n'est pas reprise.
 *
 * Vérifications (le script échoue à la moindre incohérence) :
 * - un sélecteur global ou à traiter est présent dans src/styles/rysara.css, avec les mêmes
 *   déclarations et dans le même contexte (@media, @supports) ;
 * - un sélecteur déplacé ou mort n'y est plus ;
 * - les déclarations d'un sélecteur déplacé se retrouvent dans le .css de son composant, dans le même
 *   contexte ; une @keyframes déplacée y est définie ;
 * - src/styles/rysara.css ne contient aucune règle absente du template.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const GLOBAL_FILE = join(ROOT, 'src', 'styles', 'rysara.css');

/** Classes posées sur <body> : réécrites en :host-context(…) dans les composants. */
export const BODY_STATES = ['menu-open', 'book-open', 'logo-top', 'page-resa', 'has-cur', 'ready'];

/**
 * Composants qui ont reçu leur CSS : mise en page (PR 2), composants partagés et pages de
 * présentation (PR 4), hébergements (PR 5), réservation et contact.
 * `host` : classe de l'élément hôte (remplacée par :host, ses variantes `--x` par :host(.x--y)) ;
 * `hostIds` : identifiants posés sur l'hôte par la page (`#reserver` → :host(#reserver)) ;
 * `match` : premier élément du sélecteur (après les classes de <body>) ; `keyframes` : animations
 * propres au composant. Une page (`host: null`) garde ses sélecteurs tels quels.
 */
export const COMPONENTS = [
  {
    name: 'loader',
    file: 'src/app/layout/loader/loader.component.css',
    host: 'loader',
    match: /^(\.loader(__[\w-]+)?|#loaderLogo)(?![\w-])/,
    keyframes: ['iconIn'],
  },
  {
    name: 'header',
    file: 'src/app/layout/header/header.component.css',
    host: 'header',
    match: /^\.(header(__[\w-]+)?|burger|lang)(?![\w-])/,
    keyframes: ['headerIn'],
  },
  {
    name: 'menu',
    file: 'src/app/layout/menu/menu.component.css',
    host: 'menu',
    match: /^\.menu(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    // Liste du panneau : l'hôte `.bk-rooms` reste réglé par le panneau (il place aussi l'emplacement
    // affiché avant le chargement) ; le contenu de la liste est dans le composant.
    name: 'booking-rooms',
    file: 'src/app/layout/booking-panel/booking-rooms/booking-rooms.component.css',
    host: null,
    match: /^.bk-rooms /,
    keyframes: ['bkFade'],
  },
  {
    name: 'booking-panel',
    file: 'src/app/layout/booking-panel/booking-panel.component.css',
    host: null,
    match:
      /^\.(booking(-backdrop|__[\w-]+)?|bk-[\w-]+|book(__[\w-]+)?|f(__[\w-]+|--[\w-]+)?)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'footer',
    file: 'src/app/layout/footer/footer.component.css',
    host: 'footer',
    match: /^\.(footer(__[\w-]+)?|watermark--footer)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'reserve-bar',
    file: 'src/app/layout/reserve-bar/reserve-bar.component.css',
    host: 'reserve-bar',
    match: /^\.reserve-bar(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'back-to-top',
    file: 'src/app/layout/back-to-top/back-to-top.component.css',
    host: 'to-top',
    match: /^\.to-top(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'custom-cursor',
    file: 'src/app/layout/custom-cursor/custom-cursor.component.css',
    host: null,
    match: /^\.(cur(__[\w-]+|-lbl|-dot)?|is-off)(?![\w-])/,
    keyframes: [],
  },
  // --- Composants partagés (PR 4) ---
  {
    name: 'hero',
    file: 'src/app/shared/components/hero/hero.component.css',
    host: 'hero',
    match: /^\.(hero(__[\w-]+|--[\w-]+)?|scroll-hint)(?![\w-])/,
    keyframes: ['drop'],
  },
  {
    name: 'simple-hero',
    file: 'src/app/shared/components/simple-hero/simple-hero.component.css',
    host: 'res-hero',
    match: /^\.(res-hero(__[\w-]+)?|watermark--hero)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'subnav',
    file: 'src/app/shared/components/subnav/subnav.component.css',
    host: 'subnav',
    match: /^\.subnav(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'lightbox',
    file: 'src/app/shared/components/lightbox/lightbox.component.css',
    host: 'lb',
    match: /^\.lb(__[\w-]+|--[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'reviews',
    file: 'src/app/shared/components/reviews/reviews.component.css',
    host: 'reviews',
    match: /^\.(reviews(--[\w-]+)?|rv(-dots)?|scores|watermark--rv)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'contact-cta',
    file: 'src/app/shared/components/contact-cta/contact-cta.component.css',
    host: 'cta2',
    match: /^\.cta2(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'feature-banner',
    file: 'src/app/shared/components/feature-banner/feature-banner.component.css',
    host: 'feature',
    hostIds: ['reserver'],
    match: /^(\.feature(__[\w-]+|--[\w-]+)?|#reserver)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'date-range-calendar',
    file: 'src/app/shared/components/date-range-calendar/date-range-calendar.component.css',
    host: 'cal',
    match: /^\.cal(__[\w-]+|--[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    // Carrousel (accueil et fiches) ; `#hebergements …` : réglages de l'accueil, écrits
    // :host-context(#hebergements) dans le composant.
    name: 'accommodation-carousel',
    file: 'src/app/shared/components/accommodation-carousel/accommodation-carousel.component.css',
    host: null,
    match: /^(.(carousel|track|card(__[w-]+)?|arrow(--[w-]+)?|dots)|#hebergements)(?![w-])/,
    keyframes: [],
  },
  // --- Pages de présentation (PR 4) ---
  {
    name: 'quick-booking-bar',
    file: 'src/app/pages/home/quick-booking-bar/quick-booking-bar.component.css',
    host: 'qbook',
    match: /^\.qbook(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'excursions',
    file: 'src/app/pages/home/excursions/excursions.component.css',
    host: 'excu',
    match: /^\.excu(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'home',
    file: 'src/app/pages/home/home.component.css',
    host: null,
    match: /^(\.(intro2(__[\w-]+)?|grid4|rdv(__[\w-]+)?)|#introImg)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'our-hotel',
    file: 'src/app/pages/our-hotel/our-hotel.component.css',
    host: null,
    match: /^\.(welcome(__[\w-]+)?|story(__[\w-]+)?|names)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'restaurant',
    file: 'src/app/pages/restaurant/restaurant.component.css',
    host: null,
    match:
      /^(\.(strip|menu-card(__[\w-]+)?|plates(-head)?)|#(restaurant|terrasse|petit-dejeuner))(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'events',
    file: 'src/app/pages/events/events.component.css',
    host: null,
    match:
      /^(\.(events(__[\w-]+)?|pillars(__[\w-]+)?|chiffre|reasons)|#seminaires\.chapter)(?![\w-])/,
    keyframes: [],
  },
  // --- Hébergements (PR 5) ---
  {
    name: 'accommodations',
    file: 'src/app/pages/accommodations/accommodations.component.css',
    host: null,
    match:
      /^(.(cat-head|price|studios?(__[w-]+|-wrap)?|included|rcards?(__[w-]+)?|apparts)|a.(rcard|studio)__media)(?![w-])/,
    keyframes: [],
  },
  {
    name: 'accommodation-detail',
    file: 'src/app/pages/accommodation-detail/accommodation-detail.component.css',
    host: null,
    match:
      /^.(crumbs|room-(intro|lead|card|gallery)(__[w-]+)?|facts|specs|rates--dark|rg(__[w-]+|--[w-]+)?|equip(__[w-]+)?|others)(?![w-])/,
    keyframes: [],
  },
  // --- Réservation, étape Séjour (première PR de la réservation) ---
  {
    name: 'booking-steps',
    file: 'src/app/pages/booking/booking-steps/booking-steps.component.css',
    host: 'steps',
    match: /^\.steps(?![\w-])/,
    keyframes: [],
  },
  {
    // Page : grille `.res` et ses états (`is-s1`, `cal-open`) qui règlent le récapitulatif et la
    // barre mobile, hôtes posés dans le gabarit de la page.
    name: 'booking',
    file: 'src/app/pages/booking/booking.component.css',
    host: null,
    match: /^\.res(__main)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'stay-step',
    file: 'src/app/pages/booking/stay-step/stay-step.component.css',
    host: null,
    match:
      /^\.(res-(head|reset|bar|sort|rooms)|res-tabs(__[\w-]+)?|res-count(__[\w-]+)?|rfilter|rfields--5)(?![\w-])/,
    keyframes: ['rowIn', 'roomAlert'],
  },
  {
    name: 'room-card',
    file: 'src/app/pages/booking/room-card/room-card.component.css',
    host: 'rroom',
    match: /^\.rroom(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'booking-pages',
    file: 'src/app/pages/booking/booking-pages/booking-pages.component.css',
    host: 'res-pages',
    match: /^\.(res-pages|pg)(?![\w-])/,
    keyframes: [],
  },
  {
    // L'animation rowIn est aussi définie dans ce composant (les noms d'animation sont propres à
    // chaque composant).
    name: 'booking-empty',
    file: 'src/app/pages/booking/booking-empty/booking-empty.component.css',
    host: 'res-empty',
    match: /^\.res-empty(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'booking-extras',
    file: 'src/app/pages/booking/booking-extras/booking-extras.component.css',
    host: 'res-svc',
    match: /^\.(res-svc(__[\w-]+)?|svc(-list|__[\w-]+)?)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'booking-summary',
    file: 'src/app/pages/booking/booking-summary/booking-summary.component.css',
    host: 'res-sum',
    match: /^\.res-sum(__[\w-]+)?(?![\w-])/,
    keyframes: ['sumFade'],
  },
  {
    name: 'booking-mobile-bar',
    file: 'src/app/pages/booking/booking-mobile-bar/booking-mobile-bar.component.css',
    host: 'res-mbar',
    match: /^\.res-mbar(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  // --- Réservation, étapes Coordonnées, Vérification et Merci (deuxième PR de la réservation) ---
  {
    name: 'details-step',
    file: 'src/app/pages/booking/details-step/details-step.component.css',
    host: null,
    match: /^\.rcheck(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'done-step',
    file: 'src/app/pages/booking/done-step/done-step.component.css',
    host: 'res-done',
    match: /^\.res-done(?![\w-])/,
    keyframes: [],
  },
  // --- Contact ---
  {
    name: 'contact',
    file: 'src/app/pages/contact/contact.component.css',
    host: null,
    match: /^\.(contact(__[\w-]+)?|cinfo|hours)(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'contact-form',
    file: 'src/app/pages/contact/contact-form/contact-form.component.css',
    host: 'cform',
    match: /^\.cform(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
  {
    name: 'contact-faq',
    file: 'src/app/pages/contact/contact-faq/contact-faq.component.css',
    host: 'faq',
    match: /^\.faq(__[\w-]+)?(?![\w-])/,
    keyframes: [],
  },
];

/** CSS mort : classes absentes de toutes les pages et de tous les scripts (ou remplacées). */
const DEAD = [
  { test: /\.(apparts-intro|apparts__(feature|media|text))(?![\w-])/, reason: 'aucune page' },
  { test: /\.btn--ghost(?![\w-])/, reason: 'aucune page' },
  { test: /\.cinfo__map(?![\w-])/, reason: 'aucune page' },
  { test: /\.cta(?![\w-])/, reason: 'aucune page (remplacé par .cta2)' },
  { test: /\.duo(?![\w-])/, reason: 'aucune page' },
  { test: /^\.(intro|quote|rooms?)(?![\w-])/, reason: 'aucune page' },
  { test: /\.footnote(?![\w-])/, reason: 'aucune page' },
  { test: /\.(intro2__quote|intro__img)(?![\w-])/, reason: 'aucune page' },
  { test: /\.menu__(bgs|info)(?![\w-])/, reason: 'aucune page' },
  { test: /\.loader\.quick(?![\w-])/, reason: 'jamais posée par le script' },
  { test: /\.rfields--4(?![\w-])/, reason: 'aucune page' },
  { test: /\.room__(actions|media|text)(?![\w-])/, reason: 'aucune page' },
  { test: /\.rroom__warn(?![\w-])/, reason: 'aucune page' },
  { test: /\.svc-flight(?![\w-])/, reason: 'aucune page' },
  { test: /^\.f input\[type=date\]/, reason: 'le panneau n’a pas de champ date natif' },
  { test: /^\.ac(?![\w-])/, reason: 'pas de suggestions de coordonnées (aucun profil enregistré)' },
  { test: /^\.res-note(?![\w-])/, reason: 'note de l’aperçu hors ligne du template' },
];

/** Règles qui restent globales pour de bon (décision C de l'architecture). */
const GLOBAL = [
  /^(:root|\*|\*::before|\*::after|html|body|body\.loading|img|a|button|input|select|textarea|:focus-visible)$/,
  /^\[contenteditable/,
  /^(html)?\.lenis/,
  /^\.lenis /,
  /^\.(label|display|h2|body|muted|btn|btn--light)(:hover)?$/,
  /^\.link(::after|:hover::after)?$/,
  /^\.logo-open(\.is-open|\.is-static)?$/,
  /^img\[src/,
  /^\.(reveal|img-reveal)/,
  /^\.has-cur( \*| input| textarea| select| iframe)?$/,
  /^\.page-resa$/,
  /^\.watermark$/,
  // Classes partagées par plusieurs pages (PR 4).
  /^\.(section|center|paper|ornament|manifesto|head|hscroll|intro__kicker)(?![\w-])/,
  /^\.(chapter|values?|assets?|legal|rf|res-simple|res-actions)(__[\w-]+|--[\w-]+)?(?![\w-])/,
  /^\.assets-(head|grid)(?![\w-])/,
  /^(section|article)\[id\]$/,
  // Grille des forfaits : Nos hébergements et fiches des studios (PR 5).
  /^\.rates(-wrap)?(?![\w-])/,
  // Réservation : classes communes aux étapes (Séjour, Coordonnées, Vérification, Merci).
  /^\.(res-step(__title)?|res-hint|res-error|rfields)(?![\w-])/,
  // Formulaires de la réservation et du contact (deux colonnes, champ piège).
  /^\.(rfields--2|hp)(?![\w-])/,
  // Récapitulatif en liste : Vérification et Merci.
  /^\.recap(?![\w-])/,
];

/** Animations globales (utilisées par plusieurs composants). */
const GLOBAL_KEYFRAMES = ['logoOpen', 'resIn'];

// ---------------------------------------------------------------------------------------------
// Lecture du CSS
// ---------------------------------------------------------------------------------------------

/** Espaces normalisés, comme dans le template (`a>b`, `a,b`). */
export function normalizeSelector(selector) {
  return selector
    .replace(/\s+/g, ' ')
    .replace(/\s*([>+~])\s*/g, '$1')
    .trim();
}

/** Contexte d'une règle : la suite des @media / @supports qui l'entourent, sans espaces. */
export function contextOf(node) {
  const parts = [];
  for (let parent = node.parent; parent && parent.type !== 'root'; parent = parent.parent) {
    if (parent.type === 'atrule') {
      parts.unshift(`@${parent.name} ${parent.params}`.replace(/\s+/g, ''));
    }
  }
  return parts.join(' ');
}

/**
 * Valeur normalisée : insensible à la mise en forme de Prettier (espace après la virgule,
 * zéro avant le point décimal, même après un signe moins, espaces dans les parenthèses, guillemets, casse des couleurs hexadécimales).
 */
export function normalizeValue(value) {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/(^|[^\w.])0+\.(\d)/g, '$1.$2')
    .replace(/'/g, '"')
    .replace(/#[0-9a-f]{3,8}\b/gi, (hex) => hex.toLowerCase())
    .replace(/\s*!\s*important/i, '!important')
    .trim();
}

/** Déclarations d'une règle, normalisées (`propriété:valeur`), dans l'ordre. */
export function declarationsOf(rule) {
  const declarations = [];
  rule.each((child) => {
    if (child.type === 'decl') {
      const value = `${child.value}${child.important ? '!important' : ''}`;
      declarations.push(`${child.prop.toLowerCase()}:${normalizeValue(value)}`);
    }
  });
  return declarations;
}

/** Une entrée par sélecteur (et par contexte), plus une par @keyframes. */
export function entriesOf(css, from) {
  const root = postcss.parse(css, { from });
  const entries = [];
  root.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) {
      return;
    }
    const context = contextOf(rule);
    const declarations = declarationsOf(rule);
    for (const selector of rule.selectors.map(normalizeSelector)) {
      entries.push({
        kind: 'rule',
        selector,
        context,
        declarations,
        line: rule.source?.start?.line,
      });
    }
  });
  root.walkAtRules(/keyframes$/, (atRule) => {
    entries.push({
      kind: 'keyframes',
      selector: `@keyframes ${atRule.params}`,
      name: atRule.params,
      context: contextOf(atRule),
      declarations: [],
      line: atRule.source?.start?.line,
    });
  });
  return { root, entries };
}

/** Retire les classes de <body> en tête du sélecteur (`.menu-open .header` → `.header`). */
function withoutBodyStates(selector) {
  let rest = selector;
  for (;;) {
    const match = rest.match(/^\.([\w-]+) (.+)$/);
    if (!match || !BODY_STATES.includes(match[1])) {
      return rest;
    }
    rest = match[2];
  }
}

/** Classement d'une entrée du template. */
export function classify(entry) {
  if (entry.kind === 'keyframes') {
    const component = COMPONENTS.find((c) => c.keyframes.includes(entry.name));
    if (component) {
      return { category: 'moved', component };
    }
    return { category: GLOBAL_KEYFRAMES.includes(entry.name) ? 'global' : 'pending' };
  }
  const dead = DEAD.find((d) => d.test.test(entry.selector));
  if (dead) {
    return { category: 'dead', reason: dead.reason };
  }
  if (GLOBAL.some((pattern) => pattern.test(entry.selector))) {
    return { category: 'global' };
  }
  const subject = withoutBodyStates(entry.selector);
  const component = COMPONENTS.find((c) => c.match.test(subject));
  if (component) {
    return { category: 'moved', component };
  }
  return { category: 'pending' };
}

// ---------------------------------------------------------------------------------------------
// Vérification et rapport
// ---------------------------------------------------------------------------------------------

const key = (entry) => `${entry.context} | ${entry.selector}`;

function indexBy(entries) {
  const index = new Map();
  for (const entry of entries) {
    const list = index.get(key(entry)) ?? [];
    list.push(entry);
    index.set(key(entry), list);
  }
  return index;
}

/** Vrai si une règle de `entries`, dans le contexte voulu, contient toutes les déclarations. */
function containsDeclarations(entries, context, declarations) {
  return entries.some(
    (entry) =>
      entry.kind === 'rule' &&
      entry.context === context &&
      declarations.every((declaration) => entry.declarations.includes(declaration)),
  );
}

function main() {
  const args = process.argv.slice(2);
  const option = (name) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const templateDir = resolve(option('--template') ?? join(ROOT, '..', 'rysara-template'));
  const templateFile = join(templateDir, 'assets', 'rysara.css');
  const outFile = option('--out');

  const template = entriesOf(readFileSync(templateFile, 'utf8'), templateFile).entries;
  const global = entriesOf(readFileSync(GLOBAL_FILE, 'utf8'), GLOBAL_FILE).entries;
  const globalIndex = indexBy(global);
  const templateIndex = indexBy(template);
  const componentEntries = new Map(
    COMPONENTS.map((component) => {
      const file = join(ROOT, component.file);
      return [
        component.name,
        existsSync(file) ? entriesOf(readFileSync(file, 'utf8'), file).entries : [],
      ];
    }),
  );

  const errors = [];
  const rows = [];
  for (const entry of template) {
    const result = classify(entry);
    rows.push({ entry, ...result });
    const inGlobal = (globalIndex.get(key(entry)) ?? []).some(
      (candidate) => candidate.declarations.join(';') === entry.declarations.join(';'),
    );
    const where = `line ${entry.line}: ${entry.context ? entry.context + ' ' : ''}${entry.selector}`;
    if (result.category === 'global' || result.category === 'pending') {
      if (!inGlobal) {
        errors.push(`${where} — expected in src/styles/rysara.css (${result.category})`);
      }
    } else if (globalIndex.has(key(entry))) {
      errors.push(`${where} — still in src/styles/rysara.css but classified ${result.category}`);
    }
    if (result.category === 'moved') {
      const destination = componentEntries.get(result.component.name) ?? [];
      const found =
        entry.kind === 'keyframes'
          ? destination.some((candidate) => candidate.selector === entry.selector)
          : containsDeclarations(destination, entry.context, entry.declarations);
      if (!found) {
        errors.push(`${where} — declarations not found in ${result.component.file}`);
      }
    }
  }
  for (const entry of global) {
    if (!templateIndex.has(key(entry))) {
      errors.push(
        `src/styles/rysara.css line ${entry.line}: ${entry.selector} — not in the template`,
      );
    }
  }

  const count = (category) => rows.filter((row) => row.category === category).length;
  const lines = [
    '# Inventaire du CSS du template',
    '',
    `Source : \`rysara-template/assets/rysara.css\` (${rows.length} sélecteurs et animations).`,
    '',
    '| Catégorie | Nombre | Où |',
    '|---|---:|---|',
    `| Déplacé dans un composant | ${count('moved')} | fichier .css du composant |`,
    `| Global (définitif) | ${count('global')} | src/styles/rysara.css |`,
    `| À traiter (PR des pages) | ${count('pending')} | src/styles/rysara.css, en attendant |`,
    `| Mort (non repris) | ${count('dead')} | — |`,
    '',
    '## Déplacés, par composant',
    '',
  ];
  for (const component of COMPONENTS) {
    const moved = rows.filter((row) => row.component === component);
    lines.push(`### ${component.name} (${moved.length}) — \`${component.file}\``, '');
    for (const row of moved) {
      lines.push(`- \`${row.entry.context ? row.entry.context + ' ' : ''}${row.entry.selector}\``);
    }
    lines.push('');
  }
  lines.push('## Morts', '');
  for (const row of rows.filter((r) => r.category === 'dead')) {
    lines.push(
      `- \`${row.entry.context ? row.entry.context + ' ' : ''}${row.entry.selector}\` : ${row.reason}`,
    );
  }
  lines.push('', '## Vérification', '');
  lines.push(errors.length ? `**${errors.length} incohérence(s)** :` : 'Aucune incohérence.');
  for (const error of errors) {
    lines.push(`- ${error}`);
  }
  const report = lines.join('\n') + '\n';

  if (outFile) {
    writeFileSync(resolve(outFile), report);
  }
  console.log(
    `moved ${count('moved')}, global ${count('global')}, pending ${count('pending')}, dead ${count('dead')}`,
  );
  if (errors.length) {
    console.error(`${errors.length} inconsistencies:`);
    errors.slice(0, 40).forEach((error) => console.error(`  - ${error}`));
    process.exit(1);
  }
  console.log('CSS inventory OK');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
