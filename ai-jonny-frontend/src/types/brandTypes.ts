export type BrandArchetypeId =
  | 'hero'
  | 'sage'
  | 'outlaw'
  | 'caregiver'
  | 'magician'
  | 'innocent'
  | 'explorer'
  | 'lover'
  | 'jester'
  | 'everyman'
  | 'ruler'
  | 'creator';

export interface BrandArchetypeMeta {
  id: BrandArchetypeId;
  name: string;
  motto: string;
  traits: string[];
  recommendedTone: string;
  visualDirection: string;
  accentHex: string;
}

export const BRAND_ARCHETYPES: BrandArchetypeMeta[] = [
  {
    id: 'hero',
    name: 'Hero',
    motto: 'Where there is a will, there is a way.',
    traits: ['Courageous', 'Determined', 'High-Impact'],
    recommendedTone: 'Bold, Empowering, Action-Driven',
    visualDirection: 'Strong geometric contrast, decisive sans-serifs',
    accentHex: '#DC2626'
  },
  {
    id: 'sage',
    name: 'Sage',
    motto: 'The truth will set you free.',
    traits: ['Analytical', 'Trustworthy', 'Insightful'],
    recommendedTone: 'Clear, Authoritative, Research-Backed',
    visualDirection: 'Clean whitespace, editorial serif & technical sans pairs',
    accentHex: '#2563EB'
  },
  {
    id: 'outlaw',
    name: 'Outlaw',
    motto: 'Rules are made to be broken.',
    traits: ['Disruptive', 'Fearless', 'Provocative'],
    recommendedTone: 'Direct, Unapologetic, Challenger',
    visualDirection: 'High-contrast dark surfaces with electric highlights',
    accentHex: '#111827'
  },
  {
    id: 'caregiver',
    name: 'Caregiver',
    motto: 'Love your neighbor as yourself.',
    traits: ['Warm', 'Supportive', 'Dependable'],
    recommendedTone: 'Empathetic, Reassuring, Human',
    visualDirection: 'Soft rounded shapes, calming greens and warm neutrals',
    accentHex: '#059669'
  },
  {
    id: 'magician',
    name: 'Magician',
    motto: 'Make transformative ideas happen.',
    traits: ['Visionary', 'Ingenious', 'Transformative'],
    recommendedTone: 'Inspiring, Sophisticated, Forward-Looking',
    visualDirection: 'Luminous violets, subtle gradients, futuristic clarity',
    accentHex: '#6E56CF'
  },
  {
    id: 'innocent',
    name: 'Innocent',
    motto: 'Simple joys and honest clarity.',
    traits: ['Pure', 'Optimistic', 'Transparent'],
    recommendedTone: 'Uplifting, Honest, Simple',
    visualDirection: 'Bright porcelain backgrounds, airy pastels, clean lines',
    accentHex: '#0EA5E9'
  },
  {
    id: 'explorer',
    name: 'Explorer',
    motto: 'Do not fence me in.',
    traits: ['Independent', 'Curious', 'Adventurous'],
    recommendedTone: 'Authentic, Spirited, Discovery-Led',
    visualDirection: 'Earth & sky palettes, wide framing, rugged precision',
    accentHex: '#D97706'
  },
  {
    id: 'lover',
    name: 'Lover',
    motto: 'Crafted for beauty and connection.',
    traits: ['Sensory', 'Refined', 'Passionate'],
    recommendedTone: 'Intimate, Expressive, Aesthetic',
    visualDirection: 'Elegant serif typography, warm rose/gold balance',
    accentHex: '#DB2777'
  },
  {
    id: 'jester',
    name: 'Jester',
    motto: 'Bring energy to every interaction.',
    traits: ['Playful', 'Clever', 'Memorable'],
    recommendedTone: 'Witty, Conversational, Energetic',
    visualDirection: 'Expressive color pops, dynamic badges and friendly type',
    accentHex: '#EA580C'
  },
  {
    id: 'everyman',
    name: 'Everyman',
    motto: 'Built for real people every day.',
    traits: ['Approachable', 'Grounded', 'Inclusive'],
    recommendedTone: 'Friendly, Practical, Relatable',
    visualDirection: 'Balanced everyday grids, friendly neutral blues',
    accentHex: '#475569'
  },
  {
    id: 'ruler',
    name: 'Ruler',
    motto: 'Set the standard for excellence.',
    traits: ['Commanding', 'Structured', 'Premium'],
    recommendedTone: 'Composed, Executive, Authoritative',
    visualDirection: 'Structured grid precision, navy/gold & monochrome',
    accentHex: '#1E1B4B'
  },
  {
    id: 'creator',
    name: 'Creator',
    motto: 'If you can imagine it, build it.',
    traits: ['Imaginative', 'Expressive', 'Inventive'],
    recommendedTone: 'Inventive, Craft-Focused, Original',
    visualDirection: 'Studio modularity, expressive accent swatches, crisp type',
    accentHex: '#7C3AED'
  }
];

export type LogoLayoutType = 'horizontal' | 'stacked' | 'badge';

export interface LogoVariantSpec {
  lightUrl: string;
  darkUrl: string;
  iconUrl: string;
  symbolText: string;
  layout: LogoLayoutType;
  borderRadius: number;
  letterSpacing: number;
  fontWeight: number;
}

export interface BrandGuidelinesConfig {
  usageNotes: string;
  dos: string[];
  donts: string[];
  typographyRules: string;
  visualIdentityRules: string;
}

export interface BrandIdentityRecord {
  id: string;
  brandName: string;
  businessName: string;
  industry: string;
  brandDescription: string;
  tagline: string;
  voiceTone: string;
  targetAudience: string;
  coreValues: string;
  missionStatement: string;
  visionStatement: string;
  archetype: BrandArchetypeId;
  primaryColor: string;
  secondaryColor: string;
  accentColors: string[];
  backgroundColors: string[];
  headingFont: string;
  bodyFont: string;
  visualStyle: string;
  logoUrl: string;
  logoVariations: LogoVariantSpec;
  guidelines: BrandGuidelinesConfig;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BrandWizardDraft {
  brandName: string;
  businessName: string;
  industry: string;
  brandDescription: string;
  targetAudience: string;
  missionStatement: string;
  visionStatement: string;
  tagline: string;
  voiceTone: string;
  coreValues: string;
  archetype: BrandArchetypeId;
  primaryColor: string;
  secondaryColor: string;
  accentColors: string[];
  backgroundColors: string[];
  headingFont: string;
  bodyFont: string;
  visualStyle: string;
  logoUrl: string;
  logoVariations: LogoVariantSpec;
  guidelines: BrandGuidelinesConfig;
}

export type BrandAssetCategory =
  | 'primary_logo'
  | 'secondary_logo'
  | 'brand_icon'
  | 'color_palette'
  | 'typography'
  | 'illustration'
  | 'background_graphic';

export const BRAND_ASSET_CATEGORY_LABELS: Record<BrandAssetCategory, string> = {
  primary_logo: 'Primary Logos',
  secondary_logo: 'Secondary Logos',
  brand_icon: 'Brand Icons',
  color_palette: 'Color Palettes',
  typography: 'Typography Assets',
  illustration: 'Brand Illustrations',
  background_graphic: 'Background Graphics'
};

export interface BrandAssetRecord {
  id: string;
  brandId: string | null;
  title: string;
  category: BrandAssetCategory;
  assetUrl: string;
  attachmentId: string | null;
  mimeType: string;
  fileSize: number;
  previewText: string;
  spec: Record<string, unknown> | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export const BRAND_FONT_OPTIONS = [
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Montserrat',
  'DM Sans',
  'Playfair Display',
  'Merriweather',
  'Georgia',
  'Space Grotesk',
  'Roboto'
];

export const BRAND_VISUAL_STYLE_OPTIONS = [
  'Minimal Modern',
  'Luxury Editorial',
  'Bold Tech',
  'Playful Creative',
  'Organic Heritage',
  'Corporate Precision'
];
