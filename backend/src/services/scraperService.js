'use strict';

const dns     = require('dns');
const net     = require('net');
const http    = require('http');
const https   = require('https');
const axios   = require('axios');
const cheerio = require('cheerio');
const logger  = require('../utils/logger');

const TIMEOUT_MS     = 12000;
const MAX_CHARS      = 15000;  // total budget across company + product sections
const COMPANY_CAP    = 10000; // company/compliance data gets up to this many chars
const PRODUCT_CAP    =  5000; // product catalog data gets the remainder, capped here
const USER_AGENT     = 'Mozilla/5.0 (compatible; DSAuthenticate/1.0; +https://ds-authenticate.com)';
const MAX_REDIRECTS  = 5;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB cap per page
const MAX_SUBPAGES   = 3;      // max additional pages to fetch (contact, about, etc.)

// ── Text compression ─────────────────────────────────────────────────────────
// Patterns that are pure UI chrome and carry zero compliance signal.
// Removed before sending to the LLM to save tokens.
const JUNK_PATTERNS = [
  // Navigation UI noise
  /\b(add to cart|added to cart|add to bag|view cart|go to cart|checkout|continue shopping)\b/gi,
  /\b(free shipping on orders? over|cash on delivery available|cod available)\b/gi,
  /\b(subscribe (to our|& get)|get \d+% off|sign up (for|to)|newsletter)\b/gi,
  // Repeated boilerplate fragments
  /\b(regular price|sale price|unit price|sold out|in stock|out of stock|per unit|\/\s*per)\b/gi,
  // Social/share widgets
  /\b(share (on|this)|tweet this|pin it|whatsapp|follow us on|like us on)\b/gi,
  // Generic legal boilerplate that adds no merchant-specific signal
  /all rights reserved\.?/gi,
  /powered by shopify\.?/gi,
  /powered by woocommerce\.?/gi,
  // Repetitive price formatting (₹1,299.00 ₹1,299.00 ₹1,299.00 …)
  /(₹[\d,]+\.?\d*\s*){4,}/g,
  // Long runs of whitespace/newlines collapsed earlier, but catch any survivors
  /\s{3,}/g,
];

/**
 * Compresses a text string by removing UI chrome, repeated boilerplate,
 * and patterns that carry no compliance signal.
 * Applied to both company and product text after extraction.
 */
function compress(text) {
  if (!text) return text;

  let t = text;
  for (const pat of JUNK_PATTERNS) {
    t = t.replace(pat, pat.source === '\\s{3,}' ? ' ' : ' ');
  }

  // Deduplicate consecutive repeated phrases (e.g. "PRDGY PRDGY PRDGY")
  // Removes any word/phrase of 3+ chars that repeats 3+ times in a row.
  t = t.replace(/\b(\w[\w\s]{2,40}?)(\s+\1){2,}/gi, '$1');

  return t.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Returns true if the IP is in a private/reserved range (RFC-1918, loopback,
 * link-local, cloud metadata, CGNAT, IPv6 ULA/link-local/loopback, and
 * IPv4-mapped IPv6). Used to block SSRF attacks. Unparseable input is blocked.
 */
function isPrivateIP(ip) {
  if (typeof ip !== 'string') return true;
  ip = ip.trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];

  const kind = net.isIP(ip);
  if (kind === 0) return true;

  if (kind === 6) {
    // IPv4-mapped (::ffff:a.b.c.d or ::ffff:7f00:1) -> check the embedded IPv4
    const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) return isPrivateIP(dotted[1]);
    const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const hi = parseInt(hex[1], 16), lo = parseInt(hex[2], 16);
      return isPrivateIP(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    if (ip === '::' || ip === '::1') return true;
    const first = parseInt(ip.split(':')[0] || '0', 16);
    return (
      (first & 0xfe00) === 0xfc00 ||   // fc00::/7 unique local
      (first & 0xffc0) === 0xfe80 ||   // fe80::/10 link-local
      (first & 0xffc0) === 0xfec0 ||   // fec0::/10 site-local (deprecated)
      (first & 0xff00) === 0xff00      // multicast
    );
  }

  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224                              // multicast + reserved + broadcast
  );
}

/**
 * Validates a URL is safe to fetch (not pointing at internal infrastructure).
 */
async function validateUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    const err = new Error('Invalid URL');
    err.code = 'INVALID_URL';
    throw err;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('Only HTTP/HTTPS URLs are allowed');
    err.code = 'SSRF_BLOCKED';
    throw err;
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostname) && isPrivateIP(hostname)) {
    const err = new Error(`Blocked: private IP address ${hostname}`);
    err.code = 'SSRF_BLOCKED';
    throw err;
  }

  try {
    const { address } = await dns.promises.lookup(hostname);
    if (isPrivateIP(address)) {
      const err = new Error(`Blocked: ${hostname} resolves to private IP ${address}`);
      err.code = 'SSRF_BLOCKED';
      throw err;
    }
  } catch (err) {
    if (err.code === 'SSRF_BLOCKED') throw err;
    const scrapeErr = new Error(`DNS resolution failed for ${hostname}`);
    scrapeErr.code = 'DNS_FAILED';
    throw scrapeErr;
  }
}

/**
 * dns.lookup replacement used by the HTTP agents. The address that will really
 * be connected to is checked here, so a hostname that resolves to a public IP
 * during validation but to an internal IP at connect time is still blocked.
 */
function guardedLookup(hostname, options, callback) {
  if (typeof options === 'function') { callback = options; options = {}; }
  dns.lookup(hostname, options, (err, address, family) => {
    if (err) return callback(err);
    const list = Array.isArray(address) ? address.map(a => a.address) : [address];
    const bad = list.find(isPrivateIP);
    if (bad) {
      const e = new Error(`Blocked: ${hostname} resolves to private IP ${bad}`);
      e.code = 'SSRF_BLOCKED';
      return callback(e);
    }
    callback(null, address, family);
  });
}

const httpAgent  = new http.Agent({ lookup: guardedLookup });
const httpsAgent = new https.Agent({ lookup: guardedLookup });

/**
 * Fetches a single URL and returns { html, status, finalUrl }.
 * Redirects are followed manually (max MAX_REDIRECTS) so that EVERY hop is
 * validated against the SSRF rules. Does NOT throw — returns null on failure,
 * except that SSRF_BLOCKED is rethrown so the caller can record it.
 */
async function fetchPage(url) {
  try {
    let current = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await validateUrl(current);
      const response = await axios.get(current, {
        timeout:          TIMEOUT_MS,
        maxRedirects:     0,
        maxContentLength: MAX_BODY_BYTES,
        maxBodyLength:    MAX_BODY_BYTES,
        responseType:     'text',
        httpAgent,
        httpsAgent,
        validateStatus:   () => true,
        headers: {
          'User-Agent':      USER_AGENT,
          'Accept':          'text/html,application/xhtml+xml',
          'Accept-Language': 'en-IN,en;q=0.9',
        },
      });

      if (response.status >= 300 && response.status < 400 && response.headers.location) {
        current = new URL(response.headers.location, current).href;
        continue;
      }

      if (response.status < 200 || response.status >= 300) return null;
      const ct = (response.headers['content-type'] || '').toLowerCase();
      if (!ct.includes('html')) return null;

      return { html: response.data, status: response.status, finalUrl: current };
    }
    return null; // too many redirects
  } catch (err) {
    if (err.code === 'SSRF_BLOCKED') throw err;
    return null;
  }
}

// CSS selectors that strongly indicate product catalog content.
// Matches common patterns across Shopify, WooCommerce, custom sites, etc.
const PRODUCT_SELECTORS = [
  '[class*="product"]', '[class*="Product"]',
  '[class*="prod-"]',   '[class*="-prod"]',
  '[class*="card-wrapper"]', '[class*="product-card"]',
  '[class*="item-card"]', '[class*="grid-item"]',
  '[class*="catalogue"]', '[class*="catalog"]',
  '[class*="collection"]', '[class*="Collection"]',
  '[class*="sku"]', '[class*="price-item"]',
  '[data-product-id]', '[data-product]',
  '.product', '.products', '.product-list',
  '.woocommerce-loop-product', '.wc-block-grid__product',
].join(', ');

// CSS selectors for company / compliance content.
const COMPANY_SELECTORS = [
  'footer', '[class*="footer"]', '[id*="footer"]',
  'header', '[class*="header"]', '[id*="header"]',
  'nav',    '[class*="nav"]',
  'address',
  '[class*="contact"]',  '[id*="contact"]',
  '[class*="address"]',  '[id*="address"]',
  '[class*="location"]', '[id*="location"]',
  '[class*="about"]',    '[id*="about"]',
  '[class*="company"]',  '[id*="company"]',
  '[class*="legal"]',    '[id*="legal"]',
  '[class*="policy"]',   '[id*="policy"]',
  '[class*="terms"]',    '[id*="terms"]',
  '[class*="refund"]',   '[id*="refund"]',
  '[class*="shipping"]', '[id*="shipping"]',
  '[class*="privacy"]',  '[id*="privacy"]',
  '[class*="grievance"]','[id*="grievance"]',
  '[class*="copyright"]','[id*="copyright"]',
].join(', ');

/**
 * Extracts text from an HTML page separated into two buckets:
 *   companyText — identity, address, contact, policies, legal, navigation
 *   productText — product cards, catalog listings, item grids
 *
 * Company content gets COMPANY_CAP chars; product content gets PRODUCT_CAP.
 * This ensures compliance-critical fields (address, GST, T&C) are never
 * displaced by product catalog noise, regardless of how large the catalog is.
 */
function extractStructured(html) {
  const $ = cheerio.load(html);

  // Strip non-content noise and UI chrome that bloats the token budget:
  // - locale/currency/country selectors (Shopify, WooCommerce etc. embed full country lists)
  // - cart drawers, overlays, modals, cookie banners
  // - icon-only elements and skip links
  $('script, style, noscript, iframe, svg, ' +
    '[class*="cookie-banner"], [class*="cookie-notice"], ' +
    '[id*="cookie-banner"], [class*="popup"], [class*="modal"], ' +
    '[class*="localization"], [class*="locale"], ' +
    '[class*="currency-selector"], [class*="country-selector"], ' +
    '[class*="language-selector"], [class*="lang-selector"], ' +
    '[class*="cart-drawer"], [class*="cart-notification"], ' +
    '[id*="cart-drawer"], ' +
    '[class*="disclosure"], ' +       // Shopify currency disclosure widget
    '[class*="predictive-search"], ' + // search overlay
    '[class*="visually-hidden"], [class*="visibility-hidden"], ' +
    '[class*="skip-link"]').remove();

  const seen = new Set();
  function collect(selector, cap) {
    const parts = [];
    $(selector).each((_, el) => {
      const t = $(el).text().replace(/\s+/g, ' ').trim();
      if (t.length > 5 && !seen.has(t)) {
        seen.add(t);
        parts.push(t);
      }
    });
    return parts.join(' ').slice(0, cap) || null;
  }

  const companyText = compress(collect(COMPANY_SELECTORS, COMPANY_CAP));

  // Product selectors collected after company — dedup set already excludes
  // any text already captured in the company bucket.
  const productText = compress(collect(PRODUCT_SELECTORS, PRODUCT_CAP));

  // Fallback: if neither selector matched (bare HTML, unusual structure),
  // fall back to all block-level text within the company budget.
  if (!companyText && !productText) {
    const parts = [];
    $('h1,h2,h3,h4,h5,h6,p,li,td,th').each((_, el) => {
      const t = $(el).text().replace(/\s+/g, ' ').trim();
      if (t.length > 5 && !seen.has(t)) { seen.add(t); parts.push(t); }
    });
    return { companyText: compress(parts.join(' ').slice(0, MAX_CHARS)) || null, productText: null };
  }

  return { companyText, productText };
}

/**
 * Extracts all internal links from an HTML string.
 */
function extractLinks(html, baseUrl) {
  const $ = cheerio.load(html);
  const bare = (h) => h.toLowerCase().replace(/^www\./, '');
  const domain = bare(new URL(baseUrl).hostname);
  const links = [];

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    try {
      const u = new URL(href, baseUrl);
      // Same site only: exact host or a subdomain of it. A substring test would also
      // accept links such as https://evil.test/?ref=shop.example.com
      const host = bare(u.hostname);
      const sameSite = host === domain || host.endsWith('.' + domain);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && sameSite && links.length < 50) links.push(u.href);
    } catch { /* ignore malformed */ }
  });

  return [...new Set(links)];
}

/**
 * Identifies sub-pages worth scraping (contact, about, policy pages).
 */
function pickSubpages(links, baseUrl) {
  const PRIORITY = /contact|about|address|reach|support|help|privacy|terms|refund|shipping|return|policy|store|company|who-we-are/i;
  return links
    .filter(l => PRIORITY.test(l) && l !== baseUrl)
    .slice(0, MAX_SUBPAGES);
}

/**
 * Scrapes a merchant website (homepage + key sub-pages) and returns a
 * structured result including raw HTML snapshot.
 */
async function scrape(url) {
  const result = {
    url,
    title:        null,
    description:  null,
    companyText:  null,  // identity, address, contact, policies — always prioritised
    productText:  null,  // product catalog listings — capped separately
    links:        [],
    hasSSL:       url.startsWith('https://'),
    statusCode:   null,
    rawHtml:      null,  // full HTML snapshot for monitoring diff
    subpages:     [],    // text extracted from sub-pages
    error:        null,
  };

  try {
    // ── Fetch homepage ────────────────────────────────────────────────────────
    const page = await fetchPage(url);
    if (!page) {
      result.error = 'Fetch failed or non-HTML response';
      return result;
    }

    result.statusCode = page.status;
    result.finalUrl   = page.finalUrl;
    result.rawHtml    = page.html;   // store full HTML before any manipulation

    const $ = cheerio.load(page.html);
    result.title       = $('title').first().text().trim().slice(0, 200) || null;
    result.description = ($('meta[name="description"]').attr('content') || '').trim().slice(0, 500) || null;
    result.links = extractLinks(page.html, url);

    const structured       = extractStructured(page.html);
    result.companyText     = structured.companyText;
    result.productText     = structured.productText;

    // ── Fetch sub-pages (contact, about, policy pages) ───────────────────────
    const subpageUrls = pickSubpages(result.links, url);
    for (const subUrl of subpageUrls) {
      let sub = null;
      try {
        sub = await fetchPage(subUrl);
      } catch (subErr) {
        logger.warn('Sub-page skipped', { subUrl, error: subErr.message });
      }
      if (sub?.html) {
        // Sub-pages are almost always company/policy pages — extract company bucket only
        const subStructured = extractStructured(sub.html);
        const text = subStructured.companyText || subStructured.productText;
        if (text) {
          result.subpages.push({ url: subUrl, text });
        }
      }
    }

  } catch (err) {
    if (err.code === 'SSRF_BLOCKED') {
      logger.warn('SSRF attempt blocked', { url, error: err.message });
      result.error = 'Blocked: private address range';
    } else {
      result.error = err.code || err.message || 'Scrape failed';
      logger.warn('Scraper error', { url, error: result.error });
    }
  }

  return result;
}

/**
 * Builds a structured text summary for injection into the LLM prompt.
 *
 * Layout (in order, so Claude always sees compliance data first):
 *   1. Meta — URL, SSL, status, title, description
 *   2. COMPANY & COMPLIANCE DATA — footer, address, contact, nav, policies
 *   3. Sub-pages — contact/about/policy pages scraped separately
 *   4. PRODUCT CATALOG DATA — product cards, listings (budget-capped)
 *   5. Policy links detected in the page
 *
 * Keeping company and product data in separate labelled sections lets the
 * LLM make accurate judgements on address, mandatory fields, and banned
 * content without product noise crowding out compliance signals.
 */
function formatForPrompt(scraped) {
  const lines = [`URL: ${scraped.url}`];
  if (scraped.hasSSL)      lines.push('SSL: Yes (HTTPS)');
  else                     lines.push('SSL: No (HTTP)');
  if (scraped.statusCode)  lines.push(`HTTP Status: ${scraped.statusCode}`);
  if (scraped.error)       lines.push(`Scrape Error: ${scraped.error}`);
  if (scraped.title)       lines.push(`Page Title: ${scraped.title}`);
  if (scraped.description) lines.push(`Meta Description: ${scraped.description}`);

  // ── Section 1: Company & compliance data (always first) ──────────────────
  if (scraped.companyText) {
    lines.push(`\n--- COMPANY & COMPLIANCE DATA (address, contact, policies, navigation) ---\n${scraped.companyText}`);
  } else {
    lines.push('\nCOMPANY & COMPLIANCE DATA: Not extracted');
  }

  // ── Section 2: Sub-pages (contact, about, policy) ────────────────────────
  for (const sub of (scraped.subpages || [])) {
    lines.push(`\n--- Sub-page: ${sub.url} ---\n${compress(sub.text).slice(0, 3000)}`);
  }

  // ── Section 3: Product catalog data (after company, budget-capped) ─────────
  if (scraped.productText) {
    lines.push(`\n--- PRODUCT CATALOG DATA (items sold, categories, pricing) ---\n${scraped.productText}`);
  }

  // ── Section 4: Policy/about links ────────────────────────────────────────
  if (scraped.links.length) {
    const policyLinks = scraped.links.filter(l =>
      /privacy|terms|refund|shipping|return|about|contact|policy/i.test(l)
    ).slice(0, 8);
    if (policyLinks.length) {
      lines.push(`\nPolicy/About Links:\n${policyLinks.join('\n')}`);
    }
  }

  return lines.join('\n');
}

/**
 * Convenience wrapper for tests: runs extractStructured + formatForPrompt
 * directly from raw HTML without making any network calls.
 */
function formatFromHtml(html, url = 'https://unknown') {
  const cheerio  = require('cheerio');
  const $        = cheerio.load(html);
  const title    = $('title').first().text().trim().slice(0, 200) || null;
  const desc     = ($('meta[name="description"]').attr('content') || '').trim().slice(0, 500) || null;
  const hasSSL   = url.startsWith('https://');
  const links    = extractLinks(html, url);
  const structured = extractStructured(html);

  const scraped = {
    url,
    title,
    description: desc,
    companyText: structured.companyText,
    productText: structured.productText,
    links,
    hasSSL,
    statusCode: 200,
    rawHtml: null,
    subpages: [],
    error: null,
  };

  return formatForPrompt(scraped);
}

module.exports = { scrape, formatForPrompt, extractStructured, formatFromHtml, isPrivateIP, validateUrl, fetchPage };
