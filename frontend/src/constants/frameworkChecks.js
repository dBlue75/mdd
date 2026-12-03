// The 16-point framework as shown on the landing page, in one place.
// `automated: true` means the check is assessed today. When a data source goes live for a
// "Coming soon" item, flip its flag here and the page updates. The wording must match
// what the product really does: never describe these as 16 automated checks.
export const FRAMEWORK_GROUPS = [
  {
    id: 'website',
    label: 'Website',
    items: [
      { label: 'Redirects',                 automated: true },
      { label: 'Prohibited content',        automated: true },
      { label: 'Business model',            automated: true },
      { label: 'Card-category fit (MCC)',   automated: true },
      { label: 'Mandatory disclosures',     automated: true },
      { label: 'Counterfeit risk',          automated: true },
      { label: 'Mixed business lines',      automated: true },
      { label: 'Regulatory licences',       automated: true },
    ],
  },
  {
    id: 'public',
    label: 'Public signals',
    items: [
      { label: 'E-commerce rule compliance', automated: true },
      { label: 'Reviews',                    automated: false },
      { label: 'Web traffic',                automated: false },
      { label: 'Negative news',              automated: false },
      { label: 'Domain and IP identity',     automated: false },
    ],
  },
  {
    id: 'additional',
    label: 'Additional',
    items: [
      // "disclosure", not "verification": the page must not imply a registry lookup.
      { label: 'Indian address and GST disclosure', automated: true },
      { label: 'Domain age',                        automated: false },
      { label: 'Stock-photo storefronts',           automated: false },
    ],
  },
];

export const FRAMEWORK_CHECKS = FRAMEWORK_GROUPS.flatMap(g => g.items);
