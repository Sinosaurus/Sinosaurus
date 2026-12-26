#!/usr/bin/env node
/**
 * Builds the hero banners used at the top of the two READMEs:
 *   assets/hero-en-dark-v2.svg   English, GitHub dark theme
 *   assets/hero-en-light-v2.svg  English, GitHub light theme
 *   assets/hero-zh-dark-v2.svg   Chinese, GitHub dark theme
 *   assets/hero-zh-light-v2.svg  Chinese, GitHub light theme
 *
 * The SVGs are plain static files so GitHub's image proxy can cache them.
 * Bump the `-v2` suffix whenever the artwork changes: GitHub's image cache is
 * keyed by URL and can keep serving older content for a while.
 * Run: node scripts/build-hero.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets');
const W = 1280;
const H = 290;

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans SC', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const HUB = { x: 1004, y: 146 };

/** Localised copy. `en` is the default shown on the profile; `zh` powers the linked Chinese page. */
const COPY = {
  en: {
    tagline: 'Turning complex things into handy tools.',
    aria: 'SinosaurusLee, TypeScript, Vue, VitePress and Swift. Turning complex things into handy tools.',
  },
  zh: {
    tagline: '把复杂的东西，做成顺手的工具。',
    aria: 'SinosaurusLee — TypeScript · Vue · VitePress · Swift。把复杂的东西，做成顺手的工具。',
  },
};

/** Project capsules on the right-hand topology illustration. */
const PILLS = [
  { key: 'kaiyang', label: 'Kaiyang', x: 808, y: 38, w: 148, h: 46 },
  { key: 'nova', label: 'Nova Theme', x: 1062, y: 30, w: 154, h: 46 },
  { key: 'dirtap', label: 'DirTap', x: 792, y: 204, w: 126, h: 46 },
  { key: 'hermes', label: 'Hermes', x: 1082, y: 206, w: 128, h: 46 },
];

/** Cubic link from the hub to each capsule, ending at the capsule centre. */
const LINKS = {
  kaiyang: 'M 1004 146 C 962 118 936 84 882 61',
  nova: 'M 1004 146 C 1052 118 1088 84 1139 53',
  dirtap: 'M 1004 146 C 954 180 918 212 855 227',
  hermes: 'M 1004 146 C 1054 184 1092 214 1146 229',
};

const THEMES = {
  dark: {
    bg: ['#0A1022', '#0D172B', '#092030'],
    border: '#1E293B',
    eyebrow: '#67E8F9',
    name: '#F8FAFC',
    subtitle: '#CBD5E1',
    tagline: '#94A3B8',
    bar: ['#22D3EE', '#A78BFA'],
    dot: '#94A3B8',
    dotOpacity: 0.22,
    glowA: ['#22D3EE', 0.2],
    glowB: ['#8B5CF6', 0.2],
    link: ['#22D3EE', '#A78BFA'],
    linkOpacity: 0.55,
    hubFill: '#0B1B2E',
    hubStroke: '#38BDF8',
    hubText: '#E0F2FE',
    ring: '#38BDF8',
    satellite: ['#22D3EE', '#A78BFA', '#34D399'],
    pills: {
      kaiyang: { fill: '#0B2B3B', stroke: '#22D3EE', text: '#A5F3FC', dot: '#22D3EE' },
      nova: { fill: '#231A44', stroke: '#A78BFA', text: '#DDD6FE', dot: '#A78BFA' },
      dirtap: { fill: '#0B2F29', stroke: '#34D399', text: '#A7F3D0', dot: '#34D399' },
      hermes: { fill: '#33270D', stroke: '#FBBF24', text: '#FDE68A', dot: '#FBBF24' },
    },
  },
  light: {
    bg: ['#FFFFFF', '#F5F9FF', '#ECFEFF'],
    border: '#E2E8F0',
    eyebrow: '#0E7490',
    name: '#0F172A',
    subtitle: '#334155',
    tagline: '#475569',
    bar: ['#0891B2', '#7C3AED'],
    dot: '#64748B',
    dotOpacity: 0.28,
    glowA: ['#38BDF8', 0.16],
    glowB: ['#A78BFA', 0.14],
    link: ['#0891B2', '#7C3AED'],
    linkOpacity: 0.5,
    hubFill: '#FFFFFF',
    hubStroke: '#0284C7',
    hubText: '#0F172A',
    ring: '#0284C7',
    satellite: ['#06B6D4', '#7C3AED', '#059669'],
    pills: {
      kaiyang: { fill: '#ECFEFF', stroke: '#67E8F9', text: '#0E7490', dot: '#06B6D4' },
      nova: { fill: '#F5F3FF', stroke: '#C4B5FD', text: '#5B21B6', dot: '#7C3AED' },
      dirtap: { fill: '#ECFDF5', stroke: '#6EE7B7', text: '#065F46', dot: '#059669' },
      hermes: { fill: '#FFFBEB', stroke: '#FCD34D', text: '#92400E', dot: '#D97706' },
    },
  },
};

function buildSvg(t, locale) {
  const copy = COPY[locale];
  const lines = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${copy.aria}">`,
  );
  lines.push(`  <defs>`);
  lines.push(
    `    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg[0]}"/><stop offset="0.55" stop-color="${t.bg[1]}"/><stop offset="1" stop-color="${t.bg[2]}"/></linearGradient>`,
  );
  lines.push(
    `    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.bar[0]}"/><stop offset="1" stop-color="${t.bar[1]}"/></linearGradient>`,
  );
  lines.push(
    `    <linearGradient id="link" x1="0.05" y1="0" x2="0.95" y2="1"><stop offset="0" stop-color="${t.link[0]}"/><stop offset="1" stop-color="${t.link[1]}"/></linearGradient>`,
  );
  lines.push(
    `    <radialGradient id="glowA" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${t.glowA[0]}" stop-opacity="${t.glowA[1]}"/><stop offset="1" stop-color="${t.glowA[0]}" stop-opacity="0"/></radialGradient>`,
  );
  lines.push(
    `    <radialGradient id="glowB" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${t.glowB[0]}" stop-opacity="${t.glowB[1]}"/><stop offset="1" stop-color="${t.glowB[0]}" stop-opacity="0"/></radialGradient>`,
  );
  lines.push(
    `    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${t.dot}"/></pattern>`,
  );
  lines.push(
    `    <linearGradient id="dotsFade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.38" stop-color="#fff" stop-opacity="0"/><stop offset="0.62" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>`,
  );
  lines.push(`    <mask id="dotMask"><rect width="${W}" height="${H}" fill="url(#dotsFade)"/></mask>`);
  lines.push(`    <clipPath id="frame"><rect width="${W}" height="${H}" rx="24"/></clipPath>`);
  lines.push(`  </defs>`);
  lines.push(`  <g clip-path="url(#frame)">`);
  lines.push(`    <rect width="${W}" height="${H}" fill="url(#bg)"/>`);
  lines.push(`    <circle cx="1100" cy="60" r="330" fill="url(#glowA)"/>`);
  lines.push(`    <circle cx="920" cy="250" r="310" fill="url(#glowB)"/>`);
  lines.push(`    <rect width="${W}" height="${H}" fill="url(#dots)" opacity="${t.dotOpacity}" mask="url(#dotMask)"/>`);

  // Decorative satellites around the topology.
  const satellites = [
    { x: 772, y: 152, r: 3, color: t.satellite[0] },
    { x: 980, y: 24, r: 2.4, color: t.satellite[2] },
    { x: 1210, y: 146, r: 2.6, color: t.satellite[1] },
    { x: 1006, y: 272, r: 2.4, color: t.satellite[1] },
  ];
  for (const s of satellites) {
    lines.push(`    <circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${s.color}" opacity="0.75"/>`);
  }

  // Links (drawn before capsules so their ends sit underneath).
  for (const pill of PILLS) {
    lines.push(
      `    <path d="${LINKS[pill.key]}" fill="none" stroke="url(#link)" stroke-width="1.6" stroke-linecap="round" opacity="${t.linkOpacity}"/>`,
    );
  }

  // Hub ring + monogram.
  lines.push(
    `    <circle cx="${HUB.x}" cy="${HUB.y}" r="54" fill="none" stroke="${t.ring}" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="2 7"/>`,
  );
  lines.push(
    `    <circle cx="${HUB.x}" cy="${HUB.y}" r="34" fill="${t.hubFill}" stroke="${t.hubStroke}" stroke-opacity="0.85" stroke-width="1.6"/>`,
  );
  lines.push(
    `    <text x="${HUB.x}" y="${HUB.y + 10}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="800" fill="${t.hubText}" letter-spacing="0.5">S</text>`,
  );

  // Project capsules.
  for (const pill of PILLS) {
    const c = t.pills[pill.key];
    const cy = pill.y + pill.h / 2;
    lines.push(
      `    <rect x="${pill.x}" y="${pill.y}" width="${pill.w}" height="${pill.h}" rx="${pill.h / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.4"/>`,
    );
    lines.push(`    <circle cx="${pill.x + 25}" cy="${cy}" r="4.6" fill="${c.dot}"/>`);
    lines.push(
      `    <text x="${pill.x + 40}" y="${pill.y + 29.5}" font-family="${FONT}" font-size="18" font-weight="650" fill="${c.text}">${pill.label}</text>`,
    );
  }

  // Left-hand copy.
  lines.push(
    `    <text x="64" y="86" font-family="${MONO}" font-size="15" font-weight="600" letter-spacing="3.4" fill="${t.eyebrow}">HELLO, I'M</text>`,
  );
  lines.push(
    `    <text x="60" y="162" font-family="${FONT}" font-size="72" font-weight="800" letter-spacing="-1.2" fill="${t.name}">SinosaurusLee</text>`,
  );
  lines.push(`    <rect x="64" y="184" width="76" height="4" rx="2" fill="url(#bar)"/>`);
  lines.push(
    `    <text x="64" y="226" font-family="${FONT}" font-size="22" font-weight="500" letter-spacing="0.4" fill="${t.subtitle}">TypeScript · Vue · VitePress · Swift</text>`,
  );
  lines.push(
    `    <text x="64" y="260" font-family="${FONT}" font-size="19" fill="${t.tagline}">${copy.tagline}</text>`,
  );

  lines.push(`  </g>`);
  lines.push(`  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="23.25" fill="none" stroke="${t.border}" stroke-width="1.5"/>`);
  lines.push(`</svg>`);
  return lines.join('\n') + '\n';
}

await mkdir(OUT, { recursive: true });
for (const locale of Object.keys(COPY)) {
  for (const [mode, theme] of Object.entries(THEMES)) {
    const file = path.join(OUT, `hero-${locale}-${mode}-v2.svg`);
    await writeFile(file, buildSvg(theme, locale));
    console.log(`wrote ${path.relative(ROOT, file)}`);
  }
}
