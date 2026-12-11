#!/usr/bin/env node
/**
 * Generate 301s for place URLs retired by the 4K-photo catalogue rebuild.
 *
 * The rebuild replaced 1,134 places with 231. The 155 whose names matched kept
 * their slug (slug = slugify(name)), so their URLs still resolve; the other 981
 * would 404 and take their inbound links and search equity with them.
 *
 * Input:  data/retired-place-slugs.txt  (one slug per line, already filtered to
 *         slugs that do NOT exist any more)
 * Output: vercel.json `redirects`, merged and de-duplicated.
 *
 * Usage: node scripts/generate-place-redirects.cjs [--check]
 *        --check  exit 1 if vercel.json is out of date (CI guard)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SLUGS = path.join(ROOT, 'data/retired-place-slugs.txt');
const CONFIG = path.join(ROOT, 'vercel.json');
const DESTINATION = '/places';

function readSlugs() {
  return fs
    .readFileSync(SLUGS, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    // Defensive: a slug that could act as a pattern would shadow live pages.
    .filter((slug) => /^[a-z0-9][a-z0-9-]*$/.test(slug));
}

function buildRedirects(slugs) {
  return slugs.map((slug) => ({
    source: `/places/${slug}`,
    destination: DESTINATION,
    permanent: true,
  }));
}

function main() {
  const slugs = readSlugs();
  const config = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));

  const existing = Array.isArray(config.redirects) ? config.redirects : [];
  // Keep anything that is not one of ours (there is nothing today, but a future
  // hand-written redirect must survive a regeneration).
  const ours = new Set(slugs.map((slug) => `/places/${slug}`));
  const kept = existing.filter((rule) => !ours.has(rule.source));

  const merged = [...kept, ...buildRedirects(slugs)].sort((a, b) => a.source.localeCompare(b.source));
  const next = { ...config, redirects: merged };
  const serialized = `${JSON.stringify(next, null, 2)}\n`;

  if (process.argv.includes('--check')) {
    const current = fs.readFileSync(CONFIG, 'utf8');
    if (current !== serialized) {
      console.error('[redirects] vercel.json is stale — run: node scripts/generate-place-redirects.cjs');
      process.exit(1);
    }
    console.log(`[redirects] up to date (${merged.length} rules)`);
    return;
  }

  fs.writeFileSync(CONFIG, serialized);
  console.log(`[redirects] wrote ${merged.length} rules (${slugs.length} retired places → ${DESTINATION})`);
}

main();
