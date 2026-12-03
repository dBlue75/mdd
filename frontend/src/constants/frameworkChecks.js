// The 16-point framework as shown on the landing page and on New check, in one place.
// Each item's `id` is the check id used in constants/checks.js and in stored results, so the
// two lists can be matched by id. Never match them by position: the orders differ.
// `automated: true` means the check is assessed today. When a data source goes live for a
// "Coming soon" item, flip its flag here and the page updates. The wording must match
// what the product really does: never describe these as 16 automated checks.
export const FRAMEWORK_GROUPS = [
  {
    id: 'website',
    label: 'Website',
    items: [
      { id: 'redirect', label: 'Redirects',                 automated: true },
      { id: 'banned', label: 'Prohibited content',        automated: true },
      { id: 'bizmodel', label: 'Business model',            automated: true },
      { id: 'mcc', label: 'Card-category fit (MCC)',   automated: true },
      { id: 'mandatory', label: 'Mandatory disclosures',     automated: true },
      { id: 'fake', label: 'Counterfeit risk',          automated: true },
      { id: 'multimodel', label: 'Mixed business lines',      automated: true },
      { id: 'licence', label: 'Regulatory licences',       automated: true },
    ],
  },
  {
    id: 'public',
    label: 'Public signals',
    items: [
      { id: 'compliance', label: 'E-commerce rule compliance', automated: true },
      { id: 'reviews', label: 'Reviews',                    automated: false },
      { id: 'traffic', label: 'Web traffic',                automated: false },
      { id: 'negative', label: 'Negative news',              automated: false },
      { id: 'ip', label: 'Domain and IP identity',     automated: false },
    ],
  },
  {
    id: 'additional',
    label: 'Additional',
    items: [
      // "disclosure", not "verification": the page must not imply a registry lookup.
      { id: 'indian_address', label: 'Indian address and GST disclosure', automated: true },
      { id: 'domain_age', label: 'Domain age',                        automated: false },
      { id: 'stock_images', label: 'Stock-photo storefronts',           automated: false },
    ],
  },
];

export const FRAMEWORK_CHECKS = FRAMEWORK_GROUPS.flatMap(g => g.items);
