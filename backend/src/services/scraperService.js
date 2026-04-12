'use strict';

const dns     = require('dns');
const axios   = require('axios');
const cheerio = require('cheerio');
const logger  = require('../utils/logger');

const TIMEOUT_MS     = 12000;
const MAX_CHARS      = 12000;  // increased — footer/contact sections add content
const USER_AGENT     = 'Mozilla/5.0 (compatible; DSAuthenticate/1.0; +https://ds-authenticate.com)';
const MAX_SUBPAGES   = 3;      // max additional pages to fetch (contact, about, etc.)

/**
 * Returns true if the IP is in a private/reserved range (RFC-1918, loopback,
 * link-local, AWS metadata, IPv6 ULA/loopback). Used to block SSRF attacks.
 */
function isPrivateIP(ip) {
  if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd')) return true;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 0) ||
    (a === 100 && b >= 64 && b <= 127)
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

  const hostname = parsed.hostname;
  if (/^[\d.]+$/.test(hostname) && isPrivateIP(hostname)) {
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
 * Fetches a single URL and returns { html, status, finalUrl }.
 * Does NOT throw — returns null on failure.
 */
async function fetchPage(url) {
  try {
    await validateUrl(url);
    const response = await axios.get(url, {
      timeout:        TIMEOUT_MS,
      maxRedirects:   5,
      validateStatus: () => true,
      headers: {
        'User-Agent':      USER_AGENT,
        'Accept':          'text/html,application/xhtml+xml',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
    });

    if (response.status < 200 || response.status >= 400) return null;
    const ct = (response.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('html')) return null;

    return {
      html:     response.data,
      status:   response.status,
      finalUrl: response.request?.res?.responseUrl || url,
    };
  } catch {
    return null;
  }
}

/**
 * Extracts meaningful text from an HTML string using cheerio.
 * Keeps footer/header/nav content — that's where contact info & addresses live.
 * Only strips presentational/non-content tags (script, style, iframe).
 */
function extractText(html) {
  const $ = cheerio.load(html);

  // Remove only non-content elements — DO NOT remove footer, header, nav
  $('script, style, noscript, iframe, [class*="cookie-banner"], [class*="cookie-notice"], [id*="cookie-banner"], [class*="popup"]').remove();

  const parts = [];

  // Priority elements first: headings, paragraphs, lists, table cells
  $('h1, h2, h3, h4, h5, h6, p, li, td, th').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (t.length > 5) parts.push(t);
  });

  // Footer content — explicitly targeted since it holds contact/address info
  $('footer, [class*="footer"], [id*="footer"]').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (t.length > 5) parts.push('[FOOTER] ' + t);
  });

  // Address, contact blocks
  $('address, [class*="contact"], [class*="address"], [class*="location"]').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (t.length > 5) parts.push('[CONTACT] ' + t);
  });

  // Deduplicate adjacent identical lines
  const seen = new Set();
  const deduped = parts.filter(p => {
    if (seen.has(p)) return false;
    seen.add(p);
    return true;
  });

  return deduped.join(' ').slice(0, MAX_CHARS) || null;
}

/**
 * Extracts all internal links from an HTML string.
 */
function extractLinks(html, baseUrl) {
  const $ = cheerio.load(html);
  const domain = new URL(baseUrl).hostname;
  const links = [];

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    try {
      const abs = new URL(href, baseUrl).href;
      if (abs.includes(domain) && links.length < 50) links.push(abs);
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
    bodyText:     null,
    links:        [],
    hasSSL:       url.startsWith('https://'),
    statusCode:   null,
    rawHtml:      null,   // full HTML snapshot for monitoring diff
    subpages:     [],     // text extracted from sub-pages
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
    result.rawHtml    = page.html;   // store full HTML before any manipulation

    const $ = cheerio.load(page.html);
    result.title       = $('title').first().text().trim().slice(0, 200) || null;
    result.description = ($('meta[name="description"]').attr('content') || '').trim().slice(0, 500) || null;
    result.links       = extractLinks(page.html, url);
    result.bodyText    = extractText(page.html);

    // ── Fetch sub-pages (contact, about, etc.) ────────────────────────────────
    const subpageUrls = pickSubpages(result.links, url);
    for (const subUrl of subpageUrls) {
      const sub = await fetchPage(subUrl);
      if (sub?.html) {
        const text = extractText(sub.html);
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
 * Builds a compact text summary for injection into the LLM prompt.
 * Includes homepage text + sub-page text so the LLM sees full site context.
 */
function formatForPrompt(scraped) {
  const lines = [`URL: ${scraped.url}`];
  if (scraped.hasSSL)     lines.push('SSL: Yes (HTTPS)');
  else                    lines.push('SSL: No (HTTP)');
  if (scraped.statusCode) lines.push(`HTTP Status: ${scraped.statusCode}`);
  if (scraped.error)      lines.push(`Scrape Error: ${scraped.error}`);
  if (scraped.title)      lines.push(`Page Title: ${scraped.title}`);
  if (scraped.description)lines.push(`Meta Description: ${scraped.description}`);

  if (scraped.bodyText) {
    lines.push(`\n--- Homepage Content ---\n${scraped.bodyText}`);
  } else {
    lines.push('\nHomepage Content: Not accessible');
  }

  // Include sub-page content (contact, about, etc.)
  for (const sub of (scraped.subpages || [])) {
    lines.push(`\n--- Sub-page: ${sub.url} ---\n${sub.text.slice(0, 3000)}`);
  }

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

module.exports = { scrape, formatForPrompt };
