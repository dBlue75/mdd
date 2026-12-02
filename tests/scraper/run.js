'use strict';

/**
 * Scraper Performance Test Runner
 *
 * Tests the extractStructured + formatForPrompt pipeline against saved HTML
 * fixtures — no network calls, no LLM, fully offline and deterministic.
 *
 * Usage:
 *   node tests/scraper/run.js                   # test all fixtures
 *   node tests/scraper/run.js prdgy-in          # test one fixture by folder name
 *   node tests/scraper/run.js --save            # also write results/ files for diffing
 *
 * Output:
 *   - Pass/fail per expected signal
 *   - Company vs product char counts
 *   - Token estimate (chars / 4)
 *   - Full prompt written to tests/scraper/results/<fixture>.txt if --save
 */

const fs   = require('fs');
const path = require('path');

// ── Bootstrap: load scraper from backend without starting the server ─────────
// We need dotenv so config doesn't throw on missing env vars when loading scraper
process.env.NODE_ENV        = 'test';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET      = 'test-secret-min-32-characters-padding';
process.env.DATABASE_URL    = 'postgresql://x:x@localhost/x';

// In Docker the backend root is /app; locally it's <repo>/backend.
// Walk up from __dirname until we find a directory containing package.json
// with a 'src/services/scraperService.js' — works in both environments.
function findBackendSrc() {
  const candidates = [
    path.resolve(__dirname, '../../backend/src'),   // local: repo/backend/src
    path.resolve(__dirname, '../src'),              // Docker: /app/tests/../src
    path.resolve('/app/src'),                       // Docker absolute fallback
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'services/scraperService.js'))) return c;
  }
  throw new Error('Cannot locate scraperService.js — checked:\n' + candidates.join('\n'));
}

const BACKEND = findBackendSrc();
const { extractStructured, formatFromHtml } = require(path.join(BACKEND, 'services/scraperService'));

// ── Args ─────────────────────────────────────────────────────────────────────
const args       = process.argv.slice(2);
const SAVE       = args.includes('--save');
const filterName = args.find(a => !a.startsWith('--'));

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');
const RESULTS_DIR  = path.resolve(__dirname, 'results');
if (SAVE) fs.mkdirSync(RESULTS_DIR, { recursive: true });

// ── Helpers ───────────────────────────────────────────────────────────────────
const GREEN  = s => `\x1b[32m${s}\x1b[0m`;
const RED    = s => `\x1b[31m${s}\x1b[0m`;
const YELLOW = s => `\x1b[33m${s}\x1b[0m`;
const BOLD   = s => `\x1b[1m${s}\x1b[0m`;
const DIM    = s => `\x1b[2m${s}\x1b[0m`;

function bar(n, max, width = 40) {
  const filled = Math.round((n / max) * width);
  return '[' + '█'.repeat(filled) + '░'.repeat(width - filled) + ']';
}

// ── Run all fixtures ──────────────────────────────────────────────────────────
const fixtures = fs.readdirSync(FIXTURES_DIR).filter(d => {
  if (filterName && d !== filterName) return false;
  return fs.existsSync(path.join(FIXTURES_DIR, d, 'homepage.html'));
});

if (!fixtures.length) {
  console.error(RED(`No fixtures found${filterName ? ` matching "${filterName}"` : ''}`));
  process.exit(1);
}

let totalPass = 0;
let totalFail = 0;

for (const name of fixtures) {
  const dir     = path.join(FIXTURES_DIR, name);
  const htmlPath = path.join(dir, 'homepage.html');
  const metaPath = path.join(dir, 'fixture.json');

  const html    = fs.readFileSync(htmlPath, 'utf8');
  const meta    = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
  const signals = meta.expectedSignals || {};

  console.log('\n' + '═'.repeat(60));
  console.log(BOLD(`  ${meta.name || name}`) + DIM(`  (${meta.type || '?'} · ${meta.platform || '?'} · ${meta.size || '?'})`));
  console.log(DIM(`  ${meta.url || ''}`));
  console.log('═'.repeat(60));

  const start = Date.now();

  // ── Run extraction ────────────────────────────────────────────────────────
  const structured = extractStructured(html);
  const prompt     = formatFromHtml(html, meta.url || `https://${name.replace(/-/g, '.')}`);
  const elapsed    = Date.now() - start;

  const cLen  = structured.companyText ? structured.companyText.length : 0;
  const pLen  = structured.productText ? structured.productText.length : 0;
  const total = prompt.length;
  const BUDGET = 15000;

  // ── Size report ───────────────────────────────────────────────────────────
  console.log(`\n  ${BOLD('Extraction')}  (${elapsed}ms)`);
  console.log(`  Company  ${bar(cLen, BUDGET)} ${cLen.toLocaleString()} chars  (~${Math.round(cLen/4).toLocaleString()} tokens)`);
  console.log(`  Product  ${bar(pLen, BUDGET)} ${pLen.toLocaleString()} chars  (~${Math.round(pLen/4).toLocaleString()} tokens)`);
  console.log(`  Total    ${bar(total, BUDGET)} ${total.toLocaleString()} chars  (~${Math.round(total/4).toLocaleString()} tokens)`);

  // ── Signal checks ─────────────────────────────────────────────────────────
  console.log(`\n  ${BOLD('Signal checks')}`);

  let pass = 0;
  let fail = 0;

  function check(label, found, expected = true) {
    const ok = found === expected;
    if (ok) { pass++; totalPass++; console.log(`  ${GREEN('✓')} ${label}`); }
    else    { fail++; totalFail++; console.log(`  ${RED('✗')} ${label}`); }
  }

  // Address signals
  for (const token of (signals.address || [])) {
    const found = prompt.toLowerCase().includes(token.toLowerCase());
    check(`Address token present: "${token}"`, found, true);
  }

  // Contact signals
  for (const token of (signals.contact || [])) {
    const found = prompt.includes(token);
    check(`Contact token present: "${token}"`, found, true);
  }

  // Legal entity
  for (const token of (signals.legalEntity || [])) {
    const found = prompt.toLowerCase().includes(token.toLowerCase());
    check(`Legal entity present: "${token}"`, found, true);
  }

  // Policy links/mentions
  for (const token of (signals.policies || [])) {
    const found = prompt.toLowerCase().includes(token.toLowerCase());
    check(`Policy present: "${token}"`, found, true);
  }

  // Structural checks
  check('Company section present in prompt',  prompt.includes('COMPANY & COMPLIANCE DATA'), true);
  check('Product section present in prompt',  pLen > 0 ? prompt.includes('PRODUCT CATALOG DATA') : !prompt.includes('PRODUCT CATALOG DATA'), true);
  check('Company text non-empty',             cLen > 0, true);
  check('Country dropdown not in output',     !prompt.match(/Afghanistan INR|Åland Islands INR/), true);
  check('Cart UI stripped',                   !prompt.match(/your cart is empty/i), true);
  check('Total within token budget',          total <= BUDGET * 1.2, true);  // allow 20% over for meta

  // Per-fixture
  const ratio = pLen > 0 ? (cLen / pLen).toFixed(2) : 'N/A (no products)';
  console.log(`\n  ${DIM('Company:Product ratio')} ${ratio}`);
  console.log(`  ${pass > 0 ? GREEN(`${pass} passed`) : DIM('0 passed')}  ${fail > 0 ? RED(`${fail} failed`) : DIM('0 failed')}`);

  // ── Save prompt to results file ───────────────────────────────────────────
  if (SAVE) {
    const outPath = path.join(RESULTS_DIR, `${name}.txt`);
    fs.writeFileSync(outPath, prompt);
    console.log(`  ${DIM('→ Saved: ' + path.relative(process.cwd(), outPath))}`);
  }
}

// ── Summary ───────────────────────────────────────────────────────────────────
console.log('\n' + '═'.repeat(60));
const allPassed = totalFail === 0;
console.log(BOLD('  Summary') + '  ' +
  GREEN(`${totalPass} passed`) + '  ' +
  (totalFail > 0 ? RED(`${totalFail} failed`) : DIM('0 failed'))
);
console.log('═'.repeat(60) + '\n');

process.exit(allPassed ? 0 : 1);
