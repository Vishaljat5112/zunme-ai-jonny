export type DesignCategoryId =
  | 'all'
  | 'branding'
  | 'advertising'
  | 'social'
  | 'marketing'
  | 'banners'
  | 'youtube'
  | 'social-ads'
  | 'product-ads'
  | 'promo-banners'
  | 'sales-discount'
  | 'business-ads'
  | 'event-promo'
  | 'google-display'
  | 'fb-ig-ads'
  | 'web-banners'
  | 'ecommerce-marketing'
  | 'custom';

export interface DesignCategoryMeta {
  id: DesignCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
}

export type DesignElementType =
  | 'shape'
  | 'text'
  | 'badge'
  | 'image'
  | 'image-placeholder'
  | 'brand-logo';

export type BrandBindingRole = 'primary' | 'secondary' | 'heading' | 'body' | 'logo' | 'none';

export interface DesignElementConfig {
  id: string;
  type: DesignElementType;
  name: string;
  groupId?: string;
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  rotation?: number;
  opacity?: number;
  visible?: boolean;
  locked?: boolean;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  borderRadius?: number;
  shadowBlur?: number;
  shadowColor?: string;
  shapeKind?: 'rect' | 'circle' | 'pill' | 'line' | 'triangle' | 'star';
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number | string;
  fontStyle?: 'normal' | 'italic';
  textTransform?: 'none' | 'uppercase';
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  lineHeight?: number;
  imageUrl?: string;
  objectFit?: 'cover' | 'contain';
  cropX?: number;
  cropY?: number;
  brandRole?: BrandBindingRole;
}

export interface DesignTemplateDefaultConfig {
  width?: number;
  height?: number;
  backgroundColor: string;
  gradientCss?: string;
  transparentBg?: boolean;
  backgroundImageUrl?: string;
  accentColor: string;
  secondaryColor: string;
  fontHeading: string;
  fontBody: string;
  elements: DesignElementConfig[];
}

export interface EditableDesignDocument extends DesignTemplateDefaultConfig {
  width: number;
  height: number;
}

export interface DesignTemplateMetadata {
  platform: string;
  recommendedFormat: 'PNG' | 'JPG' | 'PDF';
  dpiHint: string;
  safeAreaNote: string;
  useCase: string;
}

export interface DesignTemplate {
  id: string;
  name: string;
  category: Exclude<DesignCategoryId, 'all' | 'custom'>;
  categories: DesignCategoryId[];
  width: number;
  height: number;
  aspectLabel: string;
  description: string;
  tags: string[];
  badgeText: string;
  defaultConfig: DesignTemplateDefaultConfig;
  metadata: DesignTemplateMetadata;
}

export interface AppliedBrandKit {
  sourceItemId: string;
  brandName: string;
  tagline: string;
  voiceTone: string;
  primaryColor: string;
  secondaryColor: string;
  headingFont: string;
  bodyFont: string;
  logoUrl: string;
}

export interface InitializedDesignPayload {
  draftId: string;
  title: string;
  category: DesignCategoryId;
  templateId: string | null;
  templateName: string;
  isCustomSize: boolean;
  width: number;
  height: number;
  appliedBrand: AppliedBrandKit | null;
  defaultConfig: DesignTemplateDefaultConfig;
  metadata: DesignTemplateMetadata;
  initializedAt: string;
}

export interface DesignProjectRecord {
  id: string;
  title: string;
  category: DesignCategoryId;
  templateId: string | null;
  templateName: string;
  brandId: string | null;
  brandName: string | null;
  width: number;
  height: number;
  aspectLabel: string;
  thumbnailUrl: string;
  previewText: string;
  document: EditableDesignDocument;
  tags: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface DesignAssetLibraryItem {
  id: string;
  sourceType: 'DESIGN_ASSET' | 'BRAND_ASSET' | 'IMAGE';
  brandId: string | null;
  title: string;
  category: string;
  assetUrl: string;
  attachmentId: string | null;
  mimeType: string;
  createdAt: string;
}

export interface DesignAiCopySuggestions {
  headlines: string[];
  taglines: string[];
  descriptions: string[];
  ctas: string[];
  rewrittenText?: string;
}

export interface FormatDimensionPreset {
  id: string;
  name: string;
  width: number;
  height: number;
  aspectLabel: string;
}

export type DesignProjectGalleryTab = 'recent' | 'my-designs';
