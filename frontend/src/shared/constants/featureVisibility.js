/**
 * Canonical catalog of role-configurable AI / Studio features.
 * Admin can toggle visibility per role in Admin -> System Settings -> Feature Visibility.
 * Existing subscription / plan conditions (e.g. B2B isProActive, B2C isB2CActive) still apply.
 */
export const ROLE_FEATURES = [
  {
    id: 'content-generator',
    label: 'AI Marketing & Copywriting Studio',
    description: 'Auto-generate product titles, SEO tags, social media copy & email campaigns.',
    defaults: { seller: true, enterpriser: false, customer: false }
  },
  {
    id: 'orders-track',
    label: 'Real-Time Order Tracking & AI Maps',
    description: 'Live GPS truck location, AI estimated arrival predictions & delivery OTP proof.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'quotation-generator',
    label: 'Professional B2B Quotation Generator',
    description: 'Create GST-compliant quotes with payment schedules & AI clauses.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'boq-generator',
    label: 'BOQ Generator (Bill of Quantities)',
    description: 'Generate itemized architecture & procurement shopping lists with automated pricing.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'cost-estimator',
    label: 'AI Room Cost Estimator',
    description: 'Itemized material costing, budget estimation tiers & AI intelligence.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'projects',
    label: 'Enterprise Projects Studio',
    description: 'Manage client deliverables, execution milestones, budgets & design specs.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'client-brief',
    label: 'AI Project Brief Generator',
    description: '8-section comprehensive interior project design brief with AI synthesis.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'ai-room-visualizer',
    label: 'AI Room Visualizer & Staging',
    description: 'Upload space photos and transform styling, textures and furniture with AI.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'ai-mood-board',
    label: 'AI Mood Board Generator',
    description: 'Curate aesthetic style palettes, material textures and color swatches.',
    defaults: { seller: false, enterpriser: true, customer: false }
  },
  {
    id: 'designer-quiz',
    label: 'Design Persona & Style Blueprint',
    description: 'Tailored architectural preferences & matched catalog suggestions.',
    defaults: { seller: false, enterpriser: true, customer: false }
  }
];

export const DEFAULT_FEATURE_VISIBILITY = ROLE_FEATURES.reduce((acc, feat) => {
  acc[feat.id] = { ...feat.defaults };
  return acc;
}, {});

/**
 * Merges backend featureVisibility with defaults so missing keys fall back safely.
 */
export function mergeFeatureVisibility(raw) {
  const merged = {};
  for (const feat of ROLE_FEATURES) {
    merged[feat.id] = {
      ...feat.defaults,
      ...(raw && typeof raw === 'object' ? raw[feat.id] : {})
    };
  }
  return merged;
}

/**
 * Checks whether a feature is enabled for a given role ('seller' | 'enterpriser' | 'customer').
 */
export function isFeatureEnabledForRole(featureVisibility, featureId, role) {
  const merged = mergeFeatureVisibility(featureVisibility);
  return Boolean(merged[featureId]?.[role]);
}
