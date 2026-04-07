'use strict';

const dns     = require('dns');
const axios   = require('axios');
const cheerio = require('cheerio');
const logger  = require('../utils/logger');

const TIMEOUT_MS   = 12000;
const MAX_CHARS    = 5000;
const USER_AGENT   = 'Mozilla/5.0 (compatible; DSAuthenticate/1.0; +https://ds-authenticate.com)';

/**
 * Returns true if the IP is in a private/reserved range (RFC-1918, loopback,
 * link-local, AWS metadata, IPv6 ULA/loopback). Used to block SSRF attacks.
 */
function isPrivateIP(ip) {
  // IPv6 loopback / ULA
  if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd')) return true;

  const parts = ip.split('.').map(Number);
  if (parts.length !== 4) return false;
  const [a, b] = parts;

  return (
    a === 10 ||                           // 10.0.0.0/8
    a === 127 ||                          // 127.0.0.0/8  (loopback)
    (a === 172 && b >= 16 && b <= 31) ||  // 172.16.0.0/12
    (a === 192 && b === 168) ||           // 192.168.0.0/16
    (a === 169 && b === 254) ||           // 169.254.0.0/16 (link-local / AWS metadata)
    (a === 0) ||                          // 0.0.0.0/8
    (a === 100 && b >= 64 && b <= 127)    // 100.64.0.0/10 (CGNAT)
  );
}

/**
 * Validates a URL is safe to fetch (not pointing at internal infrastructure).
 * Throws an error with code SSRF_BLOCKED if the resolved IP is private.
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

  // Only allow http/https
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('Only HTTP/HTTPS URLs are allowed');
    err.code = 'SSRF_BLOCKED';
    throw err;
  }

  const hostname = parsed.hostname;

  // Block raw IP addresses that are private without DNS lookup
  if (/^[\d.]+$/.test(hostname) && isPrivateIP(hostname)) {
    const err = new Error(`Blocked: private IP address ${hostname}`);
    err.code = 'SSRF_BLOCKED';
    throw err;
  }

  // Resolve hostname and check the resulting IP
  try {
    const { address } = await dns.promises.lookup(hostname);
    if (isPrivateIP(address)) {
      const err = new Error(`Blocked: ${hostname} resolves to private IP ${address}`);
      err.code = 'SSRF_BLOCKED';
      throw err;
    }
  } catch (err) {
    if (err.code === 'SSRF_BLOCKED') throw err;
    // DNS resolution failure — treat as scrape error, not SSRF block
    const scrapeErr = new Error(`DNS resolution failed for ${hostname}`);
    scrapeErr.code = 'DNS_FAILED';
    throw scrapeErr;
  }
}

/**
 * Scrapes a merchant website and returns a compact content summary.
 * Falls back gracefully on errors — never throws.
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
    error:        null,
  };

  try {
    await validateUrl(url);

    const response = await axios.get(url, {
      timeout:          TIMEOUT_MS,
      maxRedirects:     5,
      validateStatus:   () => true,
      headers: {
        'User-Agent':      USER_AGENT,
        'Accept':          'text/html,application/xhtml+xml',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
    });

    result.statusCode = response.status;

    if (response.status < 200 || response.status >= 400) {
      result.error = `HTTP ${response.status}`;
      return result;
    }

    const contentType = (response.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('html')) {
      result.error = 'Non-HTML content';
      return result;
    }

    const $ = cheerio.load(response.data);

    // Remove noise
    $('script, style, noscript, header, footer, nav, aside, iframe, [class*="cookie"], [class*="popup"]').remove();

    result.title       = $('title').first().text().trim().slice(0, 200) || null;
    result.description = ($('meta[name="description"]').attr('content') || '').trim().slice(0, 500) || null;

    // Collect body text — first MAX_CHARS chars from visible elements
    const textParts = [];
    $('h1, h2, h3, h4, p, li, td, th, span[class*="product"], span[class*="price"]').each((_, el) => {
      const t = $(el).text().replace(/\s+/g, ' ').trim();
      if (t.length > 10) textParts.push(t);
    });
    result.bodyText = textParts.join(' ').slice(0, MAX_CHARS) || null;

    // Collect internal links (policy, about, contact pages)
    const domain = new URL(url).hostname;
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;
      try {
        const abs = new URL(href, url).href;
        if (abs.includes(domain) && result.links.length < 30) {
          result.links.push(abs);
        }
      } catch { /* ignore malformed */ }
    });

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
    lines.push(`\nPage Content (excerpt):\n${scraped.bodyText}`);
  } else {
    lines.push('\nPage Content: Not accessible');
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
