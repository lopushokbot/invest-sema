#!/usr/bin/env node
// Private preview for Sema: builds the site and puts a copy on the private (Tailscale-only) site at
// /preview-invest-sema/. Nothing is published. Remove it: delete ~/hub/ops/preview/invest-sema.
import { execFileSync } from 'node:child_process';
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './lib/translations.mjs';

const BASE = '/preview-invest-sema';
const OUT = join(homedir(), 'hub/ops/preview/invest-sema');
execFileSync('npx', ['astro', 'build'], { cwd: ROOT, stdio: 'inherit' });
rmSync(OUT, { recursive: true, force: true });
cpSync(join(ROOT, 'dist'), OUT, { recursive: true, filter: (f) => !/\/dist\/(admin|telegram)(\/|$)/.test(f) });

// The site uses addresses from the domain root; move them under the preview folder.
for (const f of readdirSync(OUT, { recursive: true })) {
  if (!/\.(html|css|js)$/.test(f)) continue;
  const p = join(OUT, f);
  const t = readFileSync(p, 'utf8')
    .replace(/\b(href|src|poster|data-ru)="\/(?!\/)/g, `$1="${BASE}/`)
    .replace(/url\((['"]?)\/(?!\/)/g, `url($1${BASE}/`)
    // the private site's floating "all dashboards" link would cover the menu
    .replace('</head>', '<style>#pd-back{top:auto!important;bottom:12px!important}</style></head>');
  writeFileSync(p, t);
}
console.log(`Preview → ${OUT}`);
