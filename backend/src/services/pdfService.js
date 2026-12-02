'use strict';

const logger = require('../utils/logger');
const config = require('../config');
const { normalizeFlags } = require('./resultValidator');

// Everything that originates from the merchant site or the LLM is untrusted.
function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const THEME = {
  teal:    '#028090',
  mint:    '#00A896',
  cream:   '#F5F5F5',
  white:   '#FFFFFF',
  charcoal:'#36454F',
  slate:   '#5C7A83',
  border:  '#D5E4E7',
  red:     '#D9534F',
  amber:   '#F39C12',
  green:   '#27AE60',
  redBg:   '#FDF1F1',
  amberBg: '#FEF8EC',
  greenBg: '#EDF7F2',
};

const STATUS_MAP = {
  PASS:     { label:'PASS',          icon:'✓', color:THEME.green,   bg:THEME.greenBg,  border:'#A8DFC0' },
  CAUTION:  { label:'CAUTION',       icon:'!', color:THEME.amber,   bg:THEME.amberBg,  border:'#F7CC7A' },
  FAIL:     { label:'FAIL',          icon:'✕', color:THEME.red,     bg:THEME.redBg,    border:'#EBA9A7' },
  CRITICAL: { label:'CRITICAL FAIL', icon:'✕', color:'#B02020',  bg:'#FBEAEA',   border:'#D88080' },
  INFO:     { label:'INFO',          icon:'i', color:THEME.teal,    bg:'#E8F4F6',   border:THEME.border  },
  // Grey on purpose: "not assessed" must never read as a neutral-positive result.
  NOT_ASSESSED: { label:'NOT ASSESSED', icon:'–', color:'#5F6B70', bg:'#EEF1F2', border:'#C9D0D3' },
};

const RISK_COLOR = {
  LOW:          THEME.green,
  'MEDIUM-LOW': '#5BA85A',
  MEDIUM:       THEME.amber,
  HIGH:         THEME.red,
  CRITICAL:     '#B02020',
};

const REC_COLOR = {
  APPROVE:                  THEME.green,
  'APPROVE WITH CONDITIONS': THEME.amber,
  DECLINE:                  THEME.red,
};

// All 16 checks in domain order
const CHECKS_A = [
  { id:'redirect',   num:'A.1', label:'URL / Redirect Verification'      },
  { id:'banned',     num:'A.2', label:'Banned / Restricted Content'       },
  { id:'bizmodel',   num:'A.3', label:'Business Model Legitimacy'         },
  { id:'mcc',        num:'A.4', label:'MCC Alignment'                     },
  { id:'mandatory',  num:'A.5', label:'Mandatory Disclosures'             },
  { id:'fake',       num:'A.6', label:'Counterfeit / Trademark Risk'      },
  { id:'multimodel', num:'A.7', label:'Multi-Model Business Risk'         },
  { id:'licence',    num:'A.8', label:'Regulatory Licence Compliance'     },
];

const CHECKS_B = [
  { id:'reviews',    num:'B.1', label:'Public Reviews & Reputation'       },
  { id:'traffic',    num:'B.2', label:'Web Traffic Analysis'              },
  { id:'compliance', num:'B.3', label:'E-Commerce Compliance'             },
  { id:'negative',   num:'B.4', label:'Negative News / Legal Exposure'    },
  { id:'ip',         num:'B.5', label:'IP / Domain Verification'          },
];

const CHECKS_C = [
  { id:'domain_age',    num:'C.1', label:'Domain Age'                      },
  { id:'stock_images',  num:'C.2', label:'Stock Image Analysis'             },
  { id:'indian_address',num:'C.3', label:'Indian Address & GST Verification'},
];

const ALL_CHECKS = [...CHECKS_A, ...CHECKS_B, ...CHECKS_C];

// A check counts as "not assessed" from what the stored result says, not from a
// fixed list, so reports stay accurate once a data source is added for a check.
function isNotAssessed(c) {
  return !!c && c.status === 'INFO' && /^not assessed/i.test(String(c.finding || ''));
}

// "Not assessed in this report: B.1 Public Reviews & Reputation, ..." or ''.
function notAssessedSentence(checks, checkData) {
  const missing = checks.filter(ch => isNotAssessed(checkData[ch.id]));
  if (!missing.length) return '';
  return ` <strong>Not assessed in this report:</strong> ${missing.map(ch => `${ch.num} ${ch.label}`).join(', ')}. No external data source is integrated for ${missing.length === 1 ? 'this check' : 'these checks'} yet, so ${missing.length === 1 ? 'it' : 'they'} must be verified manually before onboarding.`;
}

function statusBadge(check) {
  const s = isNotAssessed(check) ? STATUS_MAP.NOT_ASSESSED : (STATUS_MAP[check?.status] || STATUS_MAP.INFO);
  return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:3px;background:${s.bg};color:${s.color};border:1px solid ${s.border};font-weight:700;font-size:9px;font-family:'Trebuchet MS',sans-serif;white-space:nowrap">${s.icon} ${s.label}</span>`;
}

function detailedSection(checks, checkData, partLabel) {
  return checks.map(ch => {
    const c = (checkData || {})[ch.id] || { status:'INFO', finding:'—', assessment:'' };
    const s = STATUS_MAP[c.status] || STATUS_MAP.INFO;
    const narrative = esc(c.assessment || c.finding || '—');
    return `
<div style="margin-bottom:18px;page-break-inside:avoid">
  <div style="display:flex;align-items:flex-start;gap:12px;padding:14px 18px;background:${THEME.white};border:1px solid ${THEME.border};border-left:4px solid ${s.color};border-radius:0 8px 8px 0">
    <div style="flex-shrink:0;text-align:center;min-width:40px">
      <div style="font-size:10px;font-weight:700;color:${THEME.teal};font-family:'Trebuchet MS',sans-serif;letter-spacing:.1em">${ch.num}</div>
    </div>
    <div style="flex:1">
      <div style="display:flex;align-items:center;gap:10;margin-bottom:8px;flex-wrap:wrap;gap:8px">
        <span style="font-size:13px;font-weight:700;color:${THEME.charcoal};font-family:'Trebuchet MS',sans-serif">${ch.label}</span>
        ${statusBadge(c)}
      </div>
      <p style="margin:0;font-size:12px;color:${THEME.charcoal};line-height:1.8">${narrative}</p>
    </div>
  </div>
</div>`;
  }).join('');
}

/**
 * @param {object} result  analysis result
 * @param {object} [opts]   { caseId, completedAt } - makes the reference number and
 *                          report date stable across downloads
 */
function buildHtml(result, opts = {}) {
  const checkData = result.checks || {};
  const md        = result.merchantDetails || {};

  const reportDate = opts.completedAt ? new Date(opts.completedAt) : new Date();
  const generated  = reportDate.toLocaleDateString('en-IN', { day:'2-digit', month:'long', year:'numeric' });
  const year       = reportDate.getFullYear();
  const refNum     = opts.caseId
    ? `DDR-${year}-${String(opts.caseId).replace(/-/g, '').slice(0, 8).toUpperCase()}`
    : `DDR-${year}-${String(Math.floor(Math.random() * 900000) + 100000)}`;

  const rCol   = RISK_COLOR[result.overallRisk] || THEME.teal;
  const recCol = REC_COLOR[result.suggested_disposition || result.recommendation] || THEME.teal;
  const disp   = result.suggested_disposition || result.recommendation || '—';

  const passes   = ALL_CHECKS.filter(ch => checkData[ch.id]?.status === 'PASS').length;
  const cautions = ALL_CHECKS.filter(ch => checkData[ch.id]?.status === 'CAUTION').length;
  const fails    = ALL_CHECKS.filter(ch => ['FAIL','CRITICAL'].includes(checkData[ch.id]?.status)).length;
  const notAssessed = ALL_CHECKS.filter(ch => isNotAssessed(checkData[ch.id]));
  const assessedCount = ALL_CHECKS.length - notAssessed.length;

  const coverageBlock = notAssessed.length
    ? `<div style="margin:-12px 0 24px;background:${THEME.amberBg};border:1.5px solid #F7CC7A;border-radius:6px;padding:12px 16px;font-size:11px;color:${THEME.charcoal};line-height:1.7">
  <strong style="color:${THEME.amber};text-transform:uppercase;letter-spacing:.12em;font-size:9px;font-family:'Trebuchet MS',sans-serif">Data coverage</strong><br>
  ${assessedCount} of ${ALL_CHECKS.length} checks were assessed from the merchant's website. ${notAssessed.length} ${notAssessed.length === 1 ? 'was' : 'were'} not assessed because no external data source is integrated yet: ${notAssessed.map(ch => ch.num).join(', ')}. Verify ${notAssessed.length === 1 ? 'it' : 'these'} manually before onboarding.
</div>`
    : '';

  // Merchant identity table rows
  const identityRows = [
    ['Brand Name',          md.brandName         || '—'],
    ['Legal Entity',        md.legalEntity        || '—'],
    ['Registered Address',  md.registeredAddress  || '—'],
    ['Contact Details',     md.contactDetails     || '—'],
    ['GST Number',          md.gstNumber          || '—'],
    ['CIN',                 md.cin                || '—'],
    ['Business Category',   md.businessCategory   || '—'],
    ['Parent ASN',          md.parentASN          || '—'],
    ['IP Jurisdiction',     md.ipJurisdiction     || '—'],
    ['Domain Submitted',    result.domain         || '—'],
    ['MCC Code',            result.mcc ? `${result.mcc.code} — ${result.mcc.description}` : '—'],
    ['Report Date',         generated],
    ['Report Reference',    refNum],
    ['Classification',      'CONFIDENTIAL'],
  ].map((r, i) => `<tr style="background:${i%2===0?THEME.white:THEME.cream}">
    <td style="padding:8px 14px;font-size:11px;font-weight:700;color:${THEME.slate};border-right:1px solid ${THEME.border};width:200px;white-space:nowrap">${r[0]}</td>
    <td style="padding:8px 14px;font-size:12px;color:${THEME.charcoal}">${esc(r[1])}</td>
  </tr>`).join('');

  // Check matrix rows
  const matrixRows = ALL_CHECKS.map((ch, i) => {
    const c = checkData[ch.id] || { status:'INFO', finding:'—' };
    return `<tr style="background:${i%2===0?THEME.white:THEME.cream}">
      <td style="padding:8px 10px;font-size:10px;font-weight:700;color:${THEME.teal};font-family:'Trebuchet MS',sans-serif;width:48px;text-align:center">${ch.num}</td>
      <td style="padding:8px 10px;font-size:11px;font-weight:600;color:${THEME.charcoal};border-right:1px solid ${THEME.border}">${ch.label}</td>
      <td style="padding:8px 10px;border-right:1px solid ${THEME.border};width:130px">${statusBadge(c)}</td>
      <td style="padding:8px 10px;font-size:11px;color:${THEME.charcoal};line-height:1.6">${esc(c.finding || '—')}</td>
    </tr>`;
  }).join('');

  // The icon comes from the flag's tone, stated by the assessor and kept in the
  // result. Old results stored plain strings; normalizeFlags shows those as neutral.
  const FLAG_ICON = {
    positive: `<span style="color:${THEME.green};font-weight:900">✓</span>`,
    negative: `<span style="color:${THEME.red};font-weight:900">✕</span>`,
    neutral:  `<span style="color:${THEME.slate};font-weight:900">·</span>`,
  };
  const keyFlagRows = normalizeFlags(result.keyFlags, 20, 300).map(f =>
    `<li style="display:flex;gap:8px;font-size:11px;color:${THEME.charcoal};margin-bottom:6px;line-height:1.6;list-style:none;padding:6px 10px;background:${THEME.cream};border-radius:4px">${FLAG_ICON[f.tone]}<span>${esc(f.text)}</span></li>`
  ).join('');

  const conditionsBlock = (result.conditions || []).length
    ? `<div style="margin-top:16px;background:${THEME.amberBg};border:1.5px solid #F7CC7A;border-radius:6px;padding:16px 20px;page-break-inside:avoid">
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.16em;color:${THEME.amber};font-family:'Trebuchet MS',sans-serif;margin-bottom:10px;font-weight:700">Conditions for Onboarding</div>
        <ol style="padding-left:18px;margin:0">${result.conditions.map(c => `<li style="font-size:11px;color:${THEME.charcoal};margin-bottom:5px;line-height:1.6">${esc(c)}</li>`).join('')}</ol>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<title>DDR — ${esc(result.merchantName || result.domain)} — ${refNum}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Calibri,Arial,sans-serif;background:#fff;color:${THEME.charcoal};padding:28px 36px;max-width:980px;margin:0 auto;font-size:13px}
h1,h2,h3{font-family:'Trebuchet MS','Arial Black',sans-serif}
.sec-heading{font-size:9px;text-transform:uppercase;letter-spacing:.2em;color:${THEME.teal};font-family:'Trebuchet MS',sans-serif;font-weight:700;padding-bottom:6px;border-bottom:2px solid ${THEME.teal};margin:24px 0 14px}
.part-heading{font-size:13px;font-weight:700;color:#fff;font-family:'Trebuchet MS',sans-serif;padding:10px 18px;background:${THEME.teal};border-radius:6px 6px 0 0;margin-bottom:0}
table{width:100%;border-collapse:collapse}
thead tr{background:${THEME.teal}}
thead th{color:#fff;padding:9px 10px;text-align:left;font-size:8px;text-transform:uppercase;letter-spacing:.14em;font-family:'Trebuchet MS',sans-serif}
@page{size:A4;margin:18mm 14mm}
@media print{
  body{padding:0}
  .page-break{page-break-before:always}
  .no-break{page-break-inside:avoid}
}
</style></head><body>

<!-- ══════════════════════════════════════════════════════════ COVER PAGE -->
<div style="min-height:260px;background:linear-gradient(135deg,${THEME.teal} 0%,${THEME.mint} 100%);padding:32px 36px;border-radius:10px;margin-bottom:24px;position:relative;overflow:hidden">
  <div style="position:absolute;right:-60px;top:-60px;width:280px;height:280px;border-radius:50%;background:rgba(255,255,255,.06)"></div>
  <div style="position:absolute;right:60px;bottom:-40px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.04)"></div>
  <div style="position:relative;z-index:1">
    <div style="font-size:9px;color:rgba(255,255,255,.6);letter-spacing:.22em;text-transform:uppercase;font-family:'Trebuchet MS',sans-serif;margin-bottom:16px">MDD · Merchant Intelligence Platform · BFSI India</div>
    <h1 style="font-size:22px;font-weight:700;color:#fff;margin-bottom:6px;line-height:1.2">MERCHANT DUE DILIGENCE REPORT</h1>
    <div style="font-size:14px;color:rgba(255,255,255,.8);margin-bottom:20px">${esc(result.domain || '—')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:10px">
      <div style="background:rgba(255,255,255,.14);padding:6px 16px;border-radius:4px;font-size:10px;color:#fff;font-family:'Trebuchet MS',sans-serif"><strong>Ref:</strong> ${refNum}</div>
      <div style="background:rgba(255,255,255,.14);padding:6px 16px;border-radius:4px;font-size:10px;color:#fff;font-family:'Trebuchet MS',sans-serif"><strong>Date:</strong> ${generated}</div>
      <div style="background:rgba(255,255,255,.14);padding:6px 16px;border-radius:4px;font-size:10px;color:#fff;font-family:'Trebuchet MS',sans-serif"><strong>Classification:</strong> CONFIDENTIAL</div>
    </div>
  </div>
</div>

<!-- Risk / Disposition summary bar -->
<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:24px">
  <div style="border:1px solid ${THEME.border};border-top:3px solid ${rCol};border-radius:6px;padding:12px 14px;background:${THEME.cream}">
    <div style="font-size:8px;text-transform:uppercase;letter-spacing:.16em;color:${THEME.slate};font-family:'Trebuchet MS',sans-serif;font-weight:700;margin-bottom:6px">Overall Risk</div>
    <div style="font-size:18px;font-weight:700;color:${rCol};font-family:'Trebuchet MS',sans-serif">${esc(result.overallRisk || '—')}</div>
  </div>
  <div style="border:1px solid ${THEME.border};border-top:3px solid ${recCol};border-radius:6px;padding:12px 14px;background:${THEME.cream}">
    <div style="font-size:8px;text-transform:uppercase;letter-spacing:.16em;color:${THEME.slate};font-family:'Trebuchet MS',sans-serif;font-weight:700;margin-bottom:6px">Recommendation</div>
    <div style="font-size:12px;font-weight:700;color:${recCol};font-family:'Trebuchet MS',sans-serif;line-height:1.3">${esc(disp)}</div>
  </div>
  <div style="border:1px solid ${THEME.border};border-top:3px solid ${THEME.teal};border-radius:6px;padding:12px 14px;background:${THEME.cream}">
    <div style="font-size:8px;text-transform:uppercase;letter-spacing:.16em;color:${THEME.slate};font-family:'Trebuchet MS',sans-serif;font-weight:700;margin-bottom:6px">MCC Code</div>
    <div style="font-size:18px;font-weight:700;color:${THEME.teal};font-family:'Trebuchet MS',sans-serif">${esc(result.mcc?.code || '—')}</div>
    <div style="font-size:9px;color:${THEME.slate};margin-top:2px">${esc(result.mcc?.description || '')}</div>
  </div>
  <div style="border:1px solid ${THEME.border};border-top:3px solid ${THEME.slate};border-radius:6px;padding:12px 14px;background:${THEME.cream}">
    <div style="font-size:8px;text-transform:uppercase;letter-spacing:.16em;color:${THEME.slate};font-family:'Trebuchet MS',sans-serif;font-weight:700;margin-bottom:6px">Check Summary</div>
    <div style="font-size:12px;font-weight:700;font-family:'Trebuchet MS',sans-serif;line-height:1.5;white-space:nowrap">
      <div style="color:${THEME.green}">${passes} PASS</div>
      <div style="color:${THEME.amber}">${cautions} CAUTION</div>
      <div style="color:${THEME.red}">${fails} FAIL</div>${notAssessed.length ? `
      <div style="color:${THEME.slate}">${notAssessed.length} NOT ASSESSED</div>` : ''}
    </div>
  </div>
</div>
${coverageBlock}

<!-- ══════════════════════════════════════════════════════════ MERCHANT IDENTITY -->
<div class="sec-heading">1. Merchant Identity</div>
<div style="border:1px solid ${THEME.border};border-radius:8px;overflow:hidden;margin-bottom:0">
  <table><tbody>${identityRows}</tbody></table>
</div>

<!-- ══════════════════════════════════════════════════════════ EXECUTIVE SUMMARY -->
<div class="sec-heading" style="margin-top:24px">2. Executive Summary</div>
<div style="background:${THEME.cream};border-left:4px solid ${THEME.teal};padding:16px 20px;border-radius:0 8px 8px 0;font-size:12px;line-height:1.9;margin-bottom:12px">${esc(result.summary || '—')}</div>
<ul style="padding:0;margin:0 0 4px">${keyFlagRows}</ul>
${conditionsBlock}

<!-- ══════════════════════════════════════════════════════════ CHECK MATRIX -->
<div class="sec-heading page-break" style="margin-top:24px">3. Executive Summary Check Matrix</div>
<div style="border:1px solid ${THEME.border};border-radius:8px;overflow:hidden">
  <table>
    <thead><tr>
      <th style="width:48px">Ref</th>
      <th>Check Parameter</th>
      <th style="width:130px">Status</th>
      <th>Finding</th>
    </tr></thead>
    <tbody>${matrixRows}</tbody>
  </table>
</div>

<!-- ══════════════════════════════════════════════════════════ PART A -->
<div style="margin-top:28px" class="page-break">
  <div class="part-heading">Part A — Website Checks (A.1–A.8)</div>
  <div style="border:1px solid ${THEME.teal};border-top:none;border-radius:0 0 8px 8px;padding:18px 18px 8px;margin-bottom:8px">
    <p style="font-size:11px;color:${THEME.slate};line-height:1.7;margin-bottom:14px">Domain A comprises eight checks assessing website identity, business model legitimacy, MCC alignment, mandatory consumer protection disclosures, prohibited/counterfeit content, multi-model risk, and regulatory licensing requirements under Indian law (PECA 2019, COTPA 2003, Consumer Protection (E-Commerce) Rules 2020, RBI Payment Aggregator Guidelines).</p>
    ${detailedSection(CHECKS_A, checkData, 'A')}
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════ PART B -->
<div style="margin-top:20px" class="page-break">
  <div class="part-heading">Part B — Public Domain Checks (B.1–B.5)</div>
  <div style="border:1px solid ${THEME.teal};border-top:none;border-radius:0 0 8px 8px;padding:18px 18px 8px;margin-bottom:8px">
    <p style="font-size:11px;color:${THEME.slate};line-height:1.7;margin-bottom:14px">Domain B covers five checks on the merchant's public footprint: public reputation, web traffic, e-commerce compliance against the Consumer Protection (E-Commerce) Rules 2020, negative news and legal exposure, and whether the domain and hosting are consistent with the claimed business identity.${notAssessedSentence(CHECKS_B, checkData)}</p>
    ${detailedSection(CHECKS_B, checkData, 'B')}
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════ PART C -->
<div style="margin-top:20px" class="page-break">
  <div class="part-heading">Part C — Additional Due Diligence Indicators (C.1–C.3)</div>
  <div style="border:1px solid ${THEME.teal};border-top:none;border-radius:0 0 8px 8px;padding:18px 18px 8px;margin-bottom:8px">
    <p style="font-size:11px;color:${THEME.slate};line-height:1.7;margin-bottom:14px">Domain C provides three supplementary indicators: domain age, use of stock imagery that may suggest a non-operational storefront, and whether a valid Indian postal address with GST/CIN details is disclosed.${notAssessedSentence(CHECKS_C, checkData)}</p>
    ${detailedSection(CHECKS_C, checkData, 'C')}
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════ FOOTER -->
<div style="border-top:2px solid ${THEME.teal};margin-top:28px;padding-top:14px;font-size:9px;color:#8FA8AF;line-height:2">
  <strong style="color:${THEME.teal}">MDD</strong> · Merchant Intelligence Platform · BFSI India<br>
  Report Reference: ${refNum} · Generated: ${generated}<br>
  <em>This report is generated by AI-assisted analysis of the merchant's own website for compliance due diligence purposes only. It does not constitute legal, financial, or investment advice. Independent KYC/AML verification, legal review, and human oversight are required before any onboarding decision. Classification: CONFIDENTIAL — For Authorised Personnel Only.</em>
</div>

</body></html>`;
}

/**
 * Generates a PDF Buffer from a case result using Puppeteer.
 * Falls back gracefully if Puppeteer is unavailable.
 */
async function generatePDF(result) {
  if (!config.features.enablePdf) {
    logger.info('PDF generation disabled (ENABLE_PDF_GENERATION=false)');
    return null;
  }

  try {
    const puppeteer = require('puppeteer');
    const html      = buildHtml(result);

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdf = await page.pdf({
      format:          'A4',
      printBackground: true,
      margin: { top: '18mm', bottom: '18mm', left: '14mm', right: '14mm' },
    });

    await browser.close();
    logger.info('PDF generated', { size: pdf.length });
    return pdf;
  } catch (err) {
    logger.error('PDF generation failed', { error: err.message });
    return null;
  }
}

module.exports = { buildHtml, generatePDF };
