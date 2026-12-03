// Compliance check definitions and status helpers.
// Single source of truth — import from here, do not copy-paste into pages.

import { CHECK_STATUS, NEUTRAL } from './theme';

export const CHECKS = [
  // ── Domain A: Website Checks ──────────────────────────────────────────────
  {
    id: 'redirect',
    label: 'URL redirection',
    group: 'Website Checks',
    groupCode: 'A.1',
    shortDesc: 'Detects unexpected domain hops or cloaking behaviour.',
    detail: `Verifies that the final resolved URL matches the merchant's submitted domain. A redirect to a different domain can indicate cloaking, domain-squatting, or an attempt to mask the true nature of the business. This check flags any mismatch between the submitted URL and the landing page origin, and notes the number of redirect hops. Under RBI Payment Aggregator Guidelines 2020, payment facilitators are required to onboard merchants whose digital footprint is traceable and consistent.`,
  },
  {
    id: 'banned',
    label: 'Prohibited content',
    group: 'Website Checks',
    groupCode: 'A.2',
    shortDesc: 'Scans for PECA / COTPA / RBI-prohibited products.',
    detail: `Checks whether the site sells, promotes, or facilitates any category of goods or services explicitly banned by Indian law or Visa/Mastercard network rules. This includes: tobacco and nicotine products (COTPA 2003), narcotic substances (NDPS Act 1985), adult content, firearms and explosives (Arms Act 1959), online gambling (Public Gambling Act 1867), and wildlife products (Wildlife Protection Act 1972). A single CRITICAL finding here is sufficient grounds for automatic decline.`,
  },
  {
    id: 'bizmodel',
    label: 'Business model',
    group: 'Website Checks',
    groupCode: 'A.3',
    shortDesc: 'Assesses whether the model is clearly defined & legitimate.',
    detail: `Evaluates if the merchant has a coherent, clearly articulated business model — what they sell, to whom, at what price, and through what fulfilment channel. Vague, contradictory, or implausible business descriptions are a hallmark of shell merchants and front companies. The assessment looks for a clear value proposition, product/service catalogue, pricing transparency, and operational credibility signals such as inventory evidence or service delivery processes.`,
  },
  {
    id: 'mcc',
    label: 'MCC alignment',
    group: 'Website Checks',
    groupCode: 'A.4',
    shortDesc: 'Maps business activity to the correct Visa/Mastercard MCC.',
    detail: `Identifies the most appropriate Merchant Category Code (MCC) for the business based on the observed products, services, and business model. Misclassification — deliberately or accidentally — can be used to circumvent transaction monitoring, chargeback liability rules, or interchange rate structures. The check cross-references the merchant's actual activity against a complete MCC taxonomy covering all categories relevant to Indian commerce, and flags any mismatch between the self-declared and assessed MCC.`,
  },
  {
    id: 'mandatory',
    label: 'Mandatory disclosures',
    group: 'Website Checks',
    groupCode: 'A.5',
    shortDesc: 'Checks for T&C, Privacy Policy, Refund Policy & contact info.',
    detail: `Verifies the presence of all legally required consumer disclosures mandated under the Consumer Protection (E-Commerce) Rules 2020 and RBI guidelines: Terms & Conditions, Privacy Policy, Refund/Return/Cancellation Policy, Grievance Redressal Mechanism, and accessible contact details (phone, email, or physical address). Missing disclosures expose both the merchant and the acquiring bank to regulatory liability. Each missing document is individually flagged with severity.`,
  },
  {
    id: 'fake',
    label: 'Counterfeit risk',
    group: 'Website Checks',
    groupCode: 'A.6',
    shortDesc: 'Flags replica, counterfeit or trademark-infringing listings.',
    detail: `Scans for signals indicating the merchant may be selling counterfeit, replica, or trademark-infringing products — a major source of chargeback fraud and brand risk for acquiring banks. Signals include: pricing dramatically below market (e.g. "Rolex at ₹499"), explicit replica/copy language, unlicensed use of luxury or FMCG brand imagery, and product descriptions inconsistent with the claimed brand. Relevant statutes: Trade Marks Act 1999, Copyright Act 1957, BNS 2023.`,
  },
  {
    id: 'multimodel',
    label: 'Multi-model risk',
    group: 'Website Checks',
    groupCode: 'A.7',
    shortDesc: 'Detects unrelated business verticals on a single merchant.',
    detail: `Identifies merchants operating across multiple, unrelated business categories within a single website — a pattern associated with payment aggregation without a licence, front-company operations, or attempts to obscure the true nature of transactions. For example, a site simultaneously selling pharmaceuticals, financial services, and electronics warrants deeper scrutiny. Under RBI Payment Aggregator Guidelines, a merchant must have a clearly defined and singular business activity for onboarding.`,
  },
  {
    id: 'licence',
    label: 'Regulatory licence',
    group: 'Website Checks',
    groupCode: 'A.8',
    shortDesc: 'Validates mandatory licences — FSSAI, NBFC, AYUSH, RERA etc.',
    detail: `Determines whether the business activity requires a government-issued licence and verifies that evidence of the licence is present on the website. Regulated categories include: food businesses (FSSAI licence under Food Safety & Standards Act 2006), pharmaceuticals (Central Drugs Standard Control Organisation), financial services (RBI NBFC registration), real estate (RERA registration), insurance (IRDAI licence), and Ayurvedic/herbal products (AYUSH). Operating without the required licence is a statutory offence and a mandatory decline trigger.`,
  },

  // ── Domain B: Public Domain Checks ───────────────────────────────────────
  {
    id: 'reviews',
    label: 'Public reviews',
    group: 'Public Domain Checks',
    groupCode: 'B.1',
    shortDesc: 'Not assessed yet — needs a review data source (Google, Trustpilot, MouthShut).',
    detail: `Not assessed yet: no external data source is connected, so reports mark this check as Not assessed. Intended scope: Analyses publicly available merchant reviews across Google Business, Trustpilot, MouthShut, and Indian consumer forums to assess operational legitimacy. A genuine operating business accumulates an organic review footprint over time. Key signals: overall rating, volume of reviews vs merchant age, prevalence of non-delivery or refund-denial complaints, and patterns consistent with fake review manipulation. High negative review density is a leading indicator of chargeback risk.`,
  },
  {
    id: 'traffic',
    label: 'Web traffic',
    group: 'Public Domain Checks',
    groupCode: 'B.2',
    shortDesc: 'Not assessed yet — needs a web traffic data source.',
    detail: `Not assessed yet: no external data source is connected, so reports mark this check as Not assessed. Intended scope: Assesses whether the merchant has a consistent, meaningful web traffic profile consistent with the claimed scale of operations. A legitimate merchant will have an established organic search presence, referral traffic, and stable visitor trends. Newly registered domains with zero traffic, or domains with traffic spikes inconsistent with their age, are red flags. This check also cross-references traffic geography — traffic concentrated outside India for a claimed India-only business is a caution signal.`,
  },
  {
    id: 'compliance',
    label: 'E-commerce compliance',
    group: 'Public Domain Checks',
    groupCode: 'B.3',
    shortDesc: 'Checks Consumer Protection (E-Commerce) Rules 2020 adherence.',
    detail: `Evaluates compliance with the Consumer Protection (E-Commerce) Rules 2020, which impose specific obligations on e-commerce entities operating in India. Required disclosures include: legal name and registered address of the entity, GSTIN, name and contact details of the Grievance Officer (mandatory for marketplaces), and seller information on marketplace platforms. Non-compliance with these rules constitutes a regulatory violation that exposes the acquiring bank to liability under the Consumer Protection Act 2019.`,
  },
  {
    id: 'negative',
    label: 'Negative signals',
    group: 'Public Domain Checks',
    groupCode: 'B.4',
    shortDesc: 'Not assessed yet — needs a news and legal records source.',
    detail: `Not assessed yet: no external data source is connected, so reports mark this check as Not assessed. Intended scope: Searches for adverse media, regulatory actions, and legal proceedings associated with the merchant, its domain, or its principal officers. Sources include: RBI enforcement orders, SEBI notices, court judgements, Enforcement Directorate (PMLA) actions, CBI/state police FIRs, and consumer forum orders. Even a single credible adverse finding — particularly related to financial fraud or money laundering — should trigger escalation regardless of other check outcomes.`,
  },
  {
    id: 'ip',
    label: 'IP and domain verification',
    group: 'Public Domain Checks',
    groupCode: 'B.5',
    shortDesc: 'Not assessed yet — needs WHOIS and IP/ASN lookups.',
    detail: `Not assessed yet: no external data source is connected, so reports mark this check as Not assessed. Intended scope: Cross-references the WHOIS domain registrant, IP hosting jurisdiction, and ASN registrant against the merchant's claimed identity and business location. A merchant claiming to be an Indian business whose domain is registered to a foreign entity with hosting in an offshore jurisdiction (particularly known high-risk jurisdictions) is a significant red flag. This check also detects domain registration privacy shields that obscure beneficial ownership — a pattern common in fraudulent merchant applications.`,
  },

  // ── Domain C: Additional Checks ───────────────────────────────────────────
  {
    id: 'domain_age',
    label: 'Domain age',
    group: 'Additional Checks',
    groupCode: 'C.1',
    shortDesc: 'Not assessed yet — needs WHOIS registration data.',
    detail: `Not assessed yet: no external data source is connected, so reports mark this check as Not assessed. Intended scope: Verifies that the domain's registration date is consistent with the merchant's claimed operational history and transaction volume. Domains registered less than six months ago are flagged as high-risk, particularly if the merchant is claiming an established customer base or high-volume transactions. This is one of the most reliable single indicators of a synthetic or newly set-up fraudulent merchant. The check also detects recently transferred domains where the registration age may be misleading.`,
  },
  {
    id: 'stock_images',
    label: 'Stock image risk',
    group: 'Additional Checks',
    groupCode: 'C.2',
    shortDesc: 'Not assessed yet — needs image analysis.',
    detail: `Not assessed yet: no external data source is connected, so reports mark this check as Not assessed. Intended scope: Identifies whether the merchant's product photos, team photos, or office imagery are generic stock photographs rather than original content — a strong indicator of a non-operational or fraudulent storefront. Legitimate merchants typically have original product photography, real team photos, and authentic office/warehouse imagery. Sites built entirely on stock imagery with no original visual content are frequently shell companies or aggregators operating without inventory or fulfilment capability.`,
  },
  {
    id: 'indian_address',
    label: 'Indian address verification',
    group: 'Additional Checks',
    groupCode: 'C.3',
    shortDesc: 'Verifies GST/CIN-linked Indian postal address presence.',
    detail: `Confirms that the merchant has published a verifiable Indian postal address consistent with its GST registration number (GSTIN) and, where applicable, its Corporate Identification Number (CIN) from the Ministry of Corporate Affairs. The address should be complete (street, city, PIN code, state) and internally consistent. A mismatch between the address on the website and the address on file with GST authorities, or the absence of any verifiable Indian address, is a significant compliance failure under Consumer Protection (E-Commerce) Rules 2020.`,
  },
];

// Same rule the backend report uses: INFO whose finding starts with "Not assessed".
export function isNotAssessed(check) {
  return !!check && check.status === 'INFO' && /^not assessed/i.test(String(check.finding || ''));
}

// The CHECK_STATUS-shaped entry to display for a check result. An unknown status is shown
// as its raw value in neutral grey, never as an empty badge.
export function statusFor(check) {
  if (isNotAssessed(check)) return CHECK_STATUS.NOT_ASSESSED;
  return statusEntry(check?.status);
}

export function statusEntry(status) {
  if (CHECK_STATUS[status]) return CHECK_STATUS[status];
  return { ...CHECK_STATUS.NOT_ASSESSED, label: status ? String(status) : CHECK_STATUS.NOT_ASSESSED.label, border: NEUTRAL.border };
}

export const GROUP_META = {
  'Website Checks':       { label: 'Website',        count: 8 },
  'Public Domain Checks': { label: 'Public signals', count: 5 },
  'Additional Checks':    { label: 'Additional',     count: 3 },
};
