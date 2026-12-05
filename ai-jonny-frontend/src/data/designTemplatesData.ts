import {
  AppliedBrandKit,
  DesignCategoryMeta,
  DesignTemplate,
  DesignTemplateDefaultConfig
} from '../types/designTypes';
import { ADVERTISING_TEMPLATES } from './advertisingTemplatesData';

export const DESIGN_CATEGORIES: DesignCategoryMeta[] = [
  {
    id: 'all',
    label: 'All Designs',
    shortLabel: 'All Designs',
    description: 'Browse every branding, advertising, social, and marketing format preset.',
    accentColor: '#6E56CF'
  },
  {
    id: 'branding',
    label: 'Branding & Brand Identity',
    shortLabel: 'Branding',
    description: 'Logos, brand identity sheets, typography systems, and business cards.',
    accentColor: '#7C3AED'
  },
  {
    id: 'advertising',
    label: 'Advertising Creatives',
    shortLabel: 'Advertising',
    description: 'High-converting campaign graphics for Meta, Google Display, and Amazon.',
    accentColor: '#2563EB'
  },
  {
    id: 'social',
    label: 'Social Media Graphics',
    shortLabel: 'Social Media',
    description: 'Platform-sized graphics for Instagram Posts, Stories, and Facebook Feeds.',
    accentColor: '#DB2777'
  },
  {
    id: 'marketing',
    label: 'Marketing Materials',
    shortLabel: 'Marketing',
    description: 'Promotional posters, sale campaigns, product showcases, and hero flyers.',
    accentColor: '#059669'
  },
  {
    id: 'banners',
    label: 'Banners & Promotional Designs',
    shortLabel: 'Banners',
    description: 'Wide-format web headers, display ad banners, and marketplace storefront strips.',
    accentColor: '#D97706'
  },
  {
    id: 'youtube',
    label: 'YouTube Thumbnails',
    shortLabel: 'YouTube',
    description: '16:9 high-CTR creator thumbnails engineered for mobile and desktop legibility.',
    accentColor: '#DC2626'
  },
  {
    id: 'custom',
    label: 'Custom Designs',
    shortLabel: 'Custom Size',
    description: 'Start from an exact pixel canvas or aspect ratio tailored to your workflow.',
    accentColor: '#475569'
  }
];

export const DESIGN_TEMPLATES: DesignTemplate[] = [
  // =========================================================================
  // BRANDING
  // =========================================================================
  {
    id: 'branding-logo-canvas',
    name: 'Logo Design Canvas',
    category: 'branding',
    categories: ['branding'],
    width: 1024,
    height: 1024,
    aspectLabel: '1:1 Square',
    description: 'Clean 1024x1024 monogram and wordmark artboard with centered safe margins.',
    tags: ['logo', 'brand mark', 'monogram', 'square', 'identity'],
    badgeText: 'Logo Studio',
    defaultConfig: {
      backgroundColor: '#FFFFFF',
      gradientCss: 'radial-gradient(circle at 50% 38%, #F5F3FF 0%, #FFFFFF 72%)',
      accentColor: '#6E56CF',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'logo-ring',
          type: 'shape',
          name: 'Emblem Container',
          xPercent: 34,
          yPercent: 20,
          widthPercent: 32,
          heightPercent: 32,
          borderRadius: 28,
          fill: '#6E56CF',
          brandRole: 'primary'
        },
        {
          id: 'logo-slot',
          type: 'brand-logo',
          name: 'Brand Emblem / Monogram',
          xPercent: 40,
          yPercent: 26,
          widthPercent: 20,
          heightPercent: 20,
          text: 'Z',
          color: '#FFFFFF',
          fontSize: 48,
          fontWeight: 900,
          textAlign: 'center',
          brandRole: 'logo'
        },
        {
          id: 'logo-wordmark',
          type: 'text',
          name: 'Primary Wordmark',
          xPercent: 15,
          yPercent: 58,
          widthPercent: 70,
          heightPercent: 14,
          text: 'BRAND NAME',
          fontSize: 38,
          fontWeight: 800,
          color: '#111625',
          textAlign: 'center',
          brandRole: 'heading'
        },
        {
          id: 'logo-tagline',
          type: 'text',
          name: 'Tagline Subtitle',
          xPercent: 20,
          yPercent: 73,
          widthPercent: 60,
          heightPercent: 10,
          text: 'DESIGNED FOR MODERN TEAMS',
          fontSize: 15,
          fontWeight: 600,
          color: '#0EA5E9',
          textAlign: 'center',
          brandRole: 'secondary'
        }
      ]
    },
    metadata: {
      platform: 'Brand Identity',
      recommendedFormat: 'PNG',
      dpiHint: 'Transparent / 300 DPI ready',
      safeAreaNote: 'Keep mark inside 70% center safe zone for favicon scaling.',
      useCase: 'Primary brand logos, app icons, and social avatars.'
    }
  },
  {
    id: 'branding-identity-sheet',
    name: 'Brand Identity Sheet',
    category: 'branding',
    categories: ['branding'],
    width: 1600,
    height: 1200,
    aspectLabel: '4:3 Presentation',
    description: 'Multi-section styleguide sheet showcasing logo lockup, palette swatches, and type scale.',
    tags: ['brand guidelines', 'palette', 'typography', 'styleguide'],
    badgeText: 'Styleguide',
    defaultConfig: {
      backgroundColor: '#F8FAFC',
      gradientCss: 'linear-gradient(135deg, #FFFFFF 0%, #F1F5F9 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'sheet-header-bar',
          type: 'shape',
          name: 'Header Color Strip',
          xPercent: 0,
          yPercent: 0,
          widthPercent: 100,
          heightPercent: 16,
          fill: '#6E56CF',
          brandRole: 'primary'
        },
        {
          id: 'sheet-title',
          type: 'text',
          name: 'Brand System Heading',
          xPercent: 6,
          yPercent: 5,
          widthPercent: 65,
          heightPercent: 8,
          text: 'Visual Identity & Guidelines',
          fontSize: 28,
          fontWeight: 800,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'sheet-swatch-1',
          type: 'shape',
          name: 'Primary Color Swatch',
          xPercent: 6,
          yPercent: 24,
          widthPercent: 26,
          heightPercent: 28,
          borderRadius: 12,
          fill: '#6E56CF',
          brandRole: 'primary'
        },
        {
          id: 'sheet-swatch-2',
          type: 'shape',
          name: 'Secondary Color Swatch',
          xPercent: 36,
          yPercent: 24,
          widthPercent: 26,
          heightPercent: 28,
          borderRadius: 12,
          fill: '#0EA5E9',
          brandRole: 'secondary'
        },
        {
          id: 'sheet-type-specimen',
          type: 'text',
          name: 'Typography Specimen',
          xPercent: 6,
          yPercent: 60,
          widthPercent: 88,
          heightPercent: 26,
          text: 'Aa Bb Cc — Heading & Body Pairing System',
          fontSize: 24,
          fontWeight: 700,
          color: '#0F172A',
          textAlign: 'left',
          brandRole: 'body'
        }
      ]
    },
    metadata: {
      platform: 'Brand Guidelines',
      recommendedFormat: 'PDF',
      dpiHint: '300 DPI Print / Deck',
      safeAreaNote: '48px perimeter margin across all specification blocks.',
      useCase: 'Client brand handoff decks and internal design token reference.'
    }
  },
  {
    id: 'branding-business-card',
    name: 'Business Brand Card',
    category: 'branding',
    categories: ['branding', 'marketing'],
    width: 1050,
    height: 600,
    aspectLabel: '3.5 x 2 in Card',
    description: 'Print-proportioned horizontal executive card with accent bar and contact stack.',
    tags: ['business card', 'print', 'contact', 'branding'],
    badgeText: 'Print Card',
    defaultConfig: {
      backgroundColor: '#111827',
      gradientCss: 'linear-gradient(125deg, #111625 0%, #1E293B 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#38BDF8',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'card-accent',
          type: 'shape',
          name: 'Left Accent Stripe',
          xPercent: 0,
          yPercent: 0,
          widthPercent: 6,
          heightPercent: 100,
          fill: '#6E56CF',
          brandRole: 'primary'
        },
        {
          id: 'card-logo',
          type: 'brand-logo',
          name: 'Company Logo Mark',
          xPercent: 12,
          yPercent: 16,
          widthPercent: 16,
          heightPercent: 24,
          text: 'LOGO',
          color: '#FFFFFF',
          fontSize: 16,
          fontWeight: 800,
          brandRole: 'logo'
        },
        {
          id: 'card-name',
          type: 'text',
          name: 'Name & Title',
          xPercent: 12,
          yPercent: 52,
          widthPercent: 60,
          heightPercent: 18,
          text: 'Alex Morgan • Creative Director',
          fontSize: 22,
          fontWeight: 700,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'card-contact',
          type: 'text',
          name: 'Contact Metadata',
          xPercent: 12,
          yPercent: 72,
          widthPercent: 75,
          heightPercent: 14,
          text: 'hello@yourbrand.com  |  yourbrand.com',
          fontSize: 13,
          fontWeight: 500,
          color: '#CBD5E1',
          textAlign: 'left',
          brandRole: 'body'
        }
      ]
    },
    metadata: {
      platform: 'Print Collateral',
      recommendedFormat: 'PDF',
      dpiHint: '300 DPI (3.5" x 2" + bleed)',
      safeAreaNote: 'Keep contact typography at least 0.125" inside trim edges.',
      useCase: 'Executive networking cards and brand stationery.'
    }
  },

  // =========================================================================
  // ADVERTISING
  // =========================================================================
  {
    id: 'ad-facebook-feed',
    name: 'Facebook Ad',
    category: 'advertising',
    categories: ['advertising', 'banners'],
    width: 1200,
    height: 628,
    aspectLabel: '1.91:1 Link Ad',
    description: 'High-contrast Meta feed performance ad with split copy panel, CTA badge, and media slot.',
    tags: ['facebook ad', 'meta', 'paid social', 'cpc', 'campaign'],
    badgeText: 'Meta Ad',
    defaultConfig: {
      backgroundColor: '#0F172A',
      gradientCss: 'linear-gradient(115deg, #1E1B4B 0%, #312E81 58%, #4338CA 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'fb-ad-badge',
          type: 'badge',
          name: 'Offer Pill',
          xPercent: 6,
          yPercent: 14,
          widthPercent: 24,
          heightPercent: 11,
          borderRadius: 99,
          fill: '#0EA5E9',
          text: 'LIMITED LAUNCH',
          color: '#FFFFFF',
          fontSize: 12,
          fontWeight: 700,
          brandRole: 'secondary'
        },
        {
          id: 'fb-ad-headline',
          type: 'text',
          name: 'Primary Ad Headline',
          xPercent: 6,
          yPercent: 30,
          widthPercent: 48,
          heightPercent: 30,
          text: 'Scale Your Campaign Creatives 10x Faster',
          fontSize: 32,
          fontWeight: 800,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'fb-ad-cta',
          type: 'badge',
          name: 'CTA Button',
          xPercent: 6,
          yPercent: 69,
          widthPercent: 25,
          heightPercent: 14,
          borderRadius: 10,
          fill: '#6E56CF',
          text: 'Get Started ->',
          color: '#FFFFFF',
          fontSize: 15,
          fontWeight: 700,
          brandRole: 'primary'
        },
        {
          id: 'fb-ad-visual',
          type: 'image-placeholder',
          name: 'Product / Hero Visual',
          xPercent: 58,
          yPercent: 12,
          widthPercent: 36,
          heightPercent: 76,
          borderRadius: 16,
          fill: 'rgba(255,255,255,0.12)',
          stroke: 'rgba(255,255,255,0.35)'
        }
      ]
    },
    metadata: {
      platform: 'Meta Ads Manager',
      recommendedFormat: 'PNG',
      dpiHint: '72-150 DPI Web / sRGB',
      safeAreaNote: 'Keep text under 20% visual density for crisp mobile feed scaling.',
      useCase: 'Link click, lead gen, and conversion ads on Facebook.'
    }
  },
  {
    id: 'ad-facebook-carousel',
    name: 'Facebook Carousel',
    category: 'advertising',
    categories: ['advertising', 'social'],
    width: 1080,
    height: 1080,
    aspectLabel: '1:1 Carousel Tile',
    description: 'Modular square card designed for multi-frame product storytelling and swipe sequences.',
    tags: ['carousel', 'facebook', 'instagram ad', 'product card'],
    badgeText: 'Carousel 1:1',
    defaultConfig: {
      backgroundColor: '#FFFFFF',
      gradientCss: 'linear-gradient(180deg, #F8FAFF 0%, #EEF2FF 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#EC4899',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'car-step',
          type: 'badge',
          name: 'Card Index Badge',
          xPercent: 8,
          yPercent: 8,
          widthPercent: 18,
          heightPercent: 8,
          borderRadius: 99,
          fill: '#6E56CF',
          text: '01 / 04',
          color: '#FFFFFF',
          fontSize: 13,
          fontWeight: 700,
          brandRole: 'primary'
        },
        {
          id: 'car-media',
          type: 'image-placeholder',
          name: 'Showcase Frame',
          xPercent: 8,
          yPercent: 20,
          widthPercent: 84,
          heightPercent: 48,
          borderRadius: 18,
          fill: '#E2E8F0',
          stroke: '#CBD5E1'
        },
        {
          id: 'car-title',
          type: 'text',
          name: 'Benefit Headline',
          xPercent: 8,
          yPercent: 72,
          widthPercent: 84,
          heightPercent: 12,
          text: 'Highlight Key Feature #1',
          fontSize: 28,
          fontWeight: 800,
          color: '#111625',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'car-sub',
          type: 'text',
          name: 'Swipe Prompt',
          xPercent: 8,
          yPercent: 85,
          widthPercent: 84,
          heightPercent: 8,
          text: 'Swipe to explore the full collection ->',
          fontSize: 15,
          fontWeight: 600,
          color: '#6E56CF',
          textAlign: 'left',
          brandRole: 'primary'
        }
      ]
    },
    metadata: {
      platform: 'Meta Carousel',
      recommendedFormat: 'PNG',
      dpiHint: '1080x1080 crisp square',
      safeAreaNote: 'Maintain uniform visual baseline across cards 1 through 5.',
      useCase: 'Multi-feature SaaS tours and ecommerce catalog carousels.'
    }
  },
  {
    id: 'ad-google-display',
    name: 'Google Display Banner',
    category: 'advertising',
    categories: ['advertising', 'banners'],
    width: 1200,
    height: 628,
    aspectLabel: '1.91:1 Responsive Ad',
    description: 'Google Display Network responsive banner with high-legibility CTA and brand lockup.',
    tags: ['google ads', 'display', 'gdn', 'banner', 'remarketing'],
    badgeText: 'Google Ads',
    defaultConfig: {
      backgroundColor: '#FFFFFF',
      gradientCss: 'linear-gradient(120deg, #FFFFFF 0%, #EFF6FF 100%)',
      accentColor: '#2563EB',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'gdn-accent-shape',
          type: 'shape',
          name: 'Right Color Panel',
          xPercent: 60,
          yPercent: 0,
          widthPercent: 40,
          heightPercent: 100,
          fill: '#2563EB',
          brandRole: 'primary'
        },
        {
          id: 'gdn-logo',
          type: 'brand-logo',
          name: 'Brand Logo',
          xPercent: 6,
          yPercent: 14,
          widthPercent: 16,
          heightPercent: 14,
          text: 'BRAND',
          color: '#2563EB',
          fontSize: 16,
          fontWeight: 800,
          brandRole: 'logo'
        },
        {
          id: 'gdn-headline',
          type: 'text',
          name: 'Display Value Prop',
          xPercent: 6,
          yPercent: 34,
          widthPercent: 50,
          heightPercent: 28,
          text: 'Smart Automation Built For Growth Teams',
          fontSize: 30,
          fontWeight: 800,
          color: '#0F172A',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'gdn-cta',
          type: 'badge',
          name: 'Action Pill',
          xPercent: 6,
          yPercent: 70,
          widthPercent: 24,
          heightPercent: 13,
          borderRadius: 8,
          fill: '#0EA5E9',
          text: 'Try Free Today',
          color: '#FFFFFF',
          fontSize: 14,
          fontWeight: 700,
          brandRole: 'secondary'
        }
      ]
    },
    metadata: {
      platform: 'Google Display Network',
      recommendedFormat: 'JPG',
      dpiHint: 'Under 150 KB optimized export',
      safeAreaNote: 'Avoid essential copy within outermost 5% for dynamic cropping.',
      useCase: 'Google Responsive Display Campaigns and Performance Max assets.'
    }
  },
  {
    id: 'ad-amazon-banner',
    name: 'Amazon Product Banner',
    category: 'advertising',
    categories: ['advertising', 'banners'],
    width: 1200,
    height: 400,
    aspectLabel: '3:1 Storefront Strip',
    description: 'Marketplace Sponsored Brands banner balancing product cutout zone and crisp offer copy.',
    tags: ['amazon', 'sponsored brands', 'ecommerce', 'product banner'],
    badgeText: 'Amazon Brand',
    defaultConfig: {
      backgroundColor: '#0F172A',
      gradientCss: 'linear-gradient(90deg, #0F172A 0%, #1E293B 65%, #334155 100%)',
      accentColor: '#F59E0B',
      secondaryColor: '#38BDF8',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'amz-logo',
          type: 'brand-logo',
          name: 'Storefront Brand Mark',
          xPercent: 5,
          yPercent: 14,
          widthPercent: 14,
          heightPercent: 20,
          text: 'STORE',
          color: '#F59E0B',
          fontSize: 15,
          fontWeight: 800,
          brandRole: 'logo'
        },
        {
          id: 'amz-title',
          type: 'text',
          name: 'Sponsored Headline',
          xPercent: 5,
          yPercent: 40,
          widthPercent: 45,
          heightPercent: 32,
          text: 'Elevate Your Everyday Workspace Essentials',
          fontSize: 28,
          fontWeight: 800,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'amz-prod-1',
          type: 'image-placeholder',
          name: 'Hero Product Slot 1',
          xPercent: 54,
          yPercent: 14,
          widthPercent: 19,
          heightPercent: 72,
          borderRadius: 12,
          fill: 'rgba(255,255,255,0.1)',
          stroke: 'rgba(255,255,255,0.28)'
        },
        {
          id: 'amz-prod-2',
          type: 'image-placeholder',
          name: 'Hero Product Slot 2',
          xPercent: 76,
          yPercent: 14,
          widthPercent: 19,
          heightPercent: 72,
          borderRadius: 12,
          fill: 'rgba(255,255,255,0.1)',
          stroke: 'rgba(255,255,255,0.28)'
        }
      ]
    },
    metadata: {
      platform: 'Amazon Sponsored Brands',
      recommendedFormat: 'PNG',
      dpiHint: '1200x400 crisp header',
      safeAreaNote: 'Keep right showcase clean for multi-SKU product cutouts.',
      useCase: 'Amazon Storefront banners and Sponsored Brands top-of-search ads.'
    }
  },

  // =========================================================================
  // SOCIAL MEDIA
  // =========================================================================
  {
    id: 'social-instagram-post',
    name: 'Instagram Post',
    category: 'social',
    categories: ['social', 'marketing'],
    width: 1080,
    height: 1080,
    aspectLabel: '1:1 Square Feed',
    description: 'Editorial square layout with gradient card framing, bold quote typography, and handle bar.',
    tags: ['instagram', 'ig post', 'social', 'square', 'engagement'],
    badgeText: 'IG Post',
    defaultConfig: {
      backgroundColor: '#FAF5FF',
      gradientCss: 'linear-gradient(135deg, #6E56CF 0%, #EC4899 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#EC4899',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'ig-inner-card',
          type: 'shape',
          name: 'Inner Surface Frame',
          xPercent: 8,
          yPercent: 8,
          widthPercent: 84,
          heightPercent: 84,
          borderRadius: 24,
          fill: 'rgba(255, 255, 255, 0.94)'
        },
        {
          id: 'ig-tag',
          type: 'badge',
          name: 'Topic Pill',
          xPercent: 15,
          yPercent: 16,
          widthPercent: 28,
          heightPercent: 8,
          borderRadius: 99,
          fill: '#6E56CF',
          text: 'CREATOR TIP',
          color: '#FFFFFF',
          fontSize: 12,
          fontWeight: 700,
          brandRole: 'primary'
        },
        {
          id: 'ig-headline',
          type: 'text',
          name: 'Editorial Headline',
          xPercent: 15,
          yPercent: 32,
          widthPercent: 70,
          heightPercent: 34,
          text: 'Design Scroll-Stopping Visuals In Minutes.',
          fontSize: 34,
          fontWeight: 900,
          color: '#111625',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'ig-handle',
          type: 'text',
          name: 'Brand Handle',
          xPercent: 15,
          yPercent: 78,
          widthPercent: 70,
          heightPercent: 8,
          text: '@yourbrand • Save for later',
          fontSize: 14,
          fontWeight: 600,
          color: '#64748B',
          textAlign: 'left',
          brandRole: 'body'
        }
      ]
    },
    metadata: {
      platform: 'Instagram Feed',
      recommendedFormat: 'PNG',
      dpiHint: '1080x1080 sRGB',
      safeAreaNote: 'Grid-safe square margins so profile grid crops cleanly.',
      useCase: 'Announcements, thought leadership quotes, and product spotlights.'
    }
  },
  {
    id: 'social-instagram-story',
    name: 'Instagram Story',
    category: 'social',
    categories: ['social'],
    width: 1080,
    height: 1920,
    aspectLabel: '9:16 Vertical',
    description: 'Full-bleed 9:16 vertical mobile story layout respecting top profile and bottom CTA zones.',
    tags: ['instagram story', 'reels cover', 'vertical', '9:16'],
    badgeText: 'IG Story',
    defaultConfig: {
      backgroundColor: '#1E1B4B',
      gradientCss: 'linear-gradient(170deg, #312E81 0%, #6E56CF 55%, #0EA5E9 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'story-logo',
          type: 'brand-logo',
          name: 'Top Story Mark',
          xPercent: 35,
          yPercent: 12,
          widthPercent: 30,
          heightPercent: 8,
          text: 'BRAND',
          color: '#FFFFFF',
          fontSize: 16,
          fontWeight: 800,
          brandRole: 'logo'
        },
        {
          id: 'story-photo',
          type: 'image-placeholder',
          name: 'Vertical Feature Frame',
          xPercent: 12,
          yPercent: 24,
          widthPercent: 76,
          heightPercent: 38,
          borderRadius: 20,
          fill: 'rgba(255,255,255,0.16)',
          stroke: 'rgba(255,255,255,0.4)'
        },
        {
          id: 'story-title',
          type: 'text',
          name: 'Story Headline',
          xPercent: 12,
          yPercent: 66,
          widthPercent: 76,
          heightPercent: 14,
          text: 'New Drop Just Went Live',
          fontSize: 32,
          fontWeight: 900,
          color: '#FFFFFF',
          textAlign: 'center',
          brandRole: 'heading'
        },
        {
          id: 'story-cta',
          type: 'badge',
          name: 'Link Sticker Zone',
          xPercent: 22,
          yPercent: 83,
          widthPercent: 56,
          heightPercent: 7,
          borderRadius: 99,
          fill: '#FFFFFF',
          text: 'Tap Link To Explore',
          color: '#1E1B4B',
          fontSize: 15,
          fontWeight: 800
        }
      ]
    },
    metadata: {
      platform: 'Instagram Stories & Reels',
      recommendedFormat: 'PNG',
      dpiHint: '1080x1920 Vertical HD',
      safeAreaNote: 'Top 14% and bottom 14% reserved free of vital text for IG UI overlays.',
      useCase: 'Flash drops, story polls, swipe-up promos, and Reels covers.'
    }
  },
  {
    id: 'social-facebook-post',
    name: 'Facebook Post',
    category: 'social',
    categories: ['social', 'marketing'],
    width: 1200,
    height: 630,
    aspectLabel: '1.9:1 Landscape',
    description: 'Clean community & page update graphic balanced for Facebook feed previews.',
    tags: ['facebook post', 'social update', 'landscape', 'community'],
    badgeText: 'FB Post',
    defaultConfig: {
      backgroundColor: '#FFFFFF',
      gradientCss: 'linear-gradient(135deg, #F8FAFC 0%, #E0E7FF 100%)',
      accentColor: '#4F46E5',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'fb-post-tag',
          type: 'badge',
          name: 'Update Tag',
          xPercent: 7,
          yPercent: 16,
          widthPercent: 22,
          heightPercent: 11,
          borderRadius: 99,
          fill: '#4F46E5',
          text: 'COMMUNITY',
          color: '#FFFFFF',
          fontSize: 12,
          fontWeight: 700,
          brandRole: 'primary'
        },
        {
          id: 'fb-post-headline',
          type: 'text',
          name: 'Post Headline',
          xPercent: 7,
          yPercent: 33,
          widthPercent: 52,
          heightPercent: 34,
          text: 'Weekly Insights & Product Roadmap Highlights',
          fontSize: 30,
          fontWeight: 800,
          color: '#111625',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'fb-post-media',
          type: 'image-placeholder',
          name: 'Feature Visual',
          xPercent: 63,
          yPercent: 14,
          widthPercent: 31,
          heightPercent: 72,
          borderRadius: 16,
          fill: '#CBD5E1',
          stroke: '#94A3B8'
        }
      ]
    },
    metadata: {
      platform: 'Facebook Page Feed',
      recommendedFormat: 'PNG',
      dpiHint: '1200x630 crisp landscape',
      safeAreaNote: 'High contrast text sized for mobile feed cards.',
      useCase: 'Event announcements, blog share graphics, and page updates.'
    }
  },
  {
    id: 'social-youtube-thumbnail',
    name: 'YouTube Thumbnail',
    category: 'youtube',
    categories: ['youtube', 'social'],
    width: 1280,
    height: 720,
    aspectLabel: '16:9 HD',
    description: 'High-impact creator thumbnail layout with oversized 3-word hook and subject cutout zone.',
    tags: ['youtube', 'thumbnail', 'creator', '1280x720', 'video cover'],
    badgeText: 'YT 1280x720',
    defaultConfig: {
      backgroundColor: '#090D16',
      gradientCss: 'linear-gradient(120deg, #0F172A 0%, #3B0764 55%, #DC2626 100%)',
      accentColor: '#EF4444',
      secondaryColor: '#FACC15',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'yt-badge',
          type: 'badge',
          name: 'Emphasis Callout',
          xPercent: 6,
          yPercent: 14,
          widthPercent: 24,
          heightPercent: 11,
          borderRadius: 8,
          fill: '#FACC15',
          text: '2026 GUIDE',
          color: '#0F172A',
          fontSize: 13,
          fontWeight: 900,
          brandRole: 'secondary'
        },
        {
          id: 'yt-title',
          type: 'text',
          name: 'Big Hook Headline',
          xPercent: 6,
          yPercent: 30,
          widthPercent: 48,
          heightPercent: 44,
          text: 'STOP DOING THIS ON DAY ONE',
          fontSize: 40,
          fontWeight: 900,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'yt-subject',
          type: 'image-placeholder',
          name: 'Creator / Subject Cutout',
          xPercent: 57,
          yPercent: 10,
          widthPercent: 38,
          heightPercent: 80,
          borderRadius: 18,
          fill: 'rgba(255,255,255,0.14)',
          stroke: '#FACC15'
        }
      ]
    },
    metadata: {
      platform: 'YouTube Studio',
      recommendedFormat: 'JPG',
      dpiHint: '1280x720 (< 2 MB)',
      safeAreaNote: 'Bottom-right corner avoided so YouTube duration timestamp never covers text.',
      useCase: 'YouTube tutorials, vlogs, reviews, and launch livestreams.'
    }
  },

  // =========================================================================
  // MARKETING
  // =========================================================================
  {
    id: 'mkt-promotional-banner',
    name: 'Promotional Banner',
    category: 'marketing',
    categories: ['marketing', 'banners'],
    width: 1920,
    height: 600,
    aspectLabel: '3.2:1 Wide Hero',
    description: 'Ultra-wide website hero and campaign strip with bold headline, subcopy, and CTA pill.',
    tags: ['promo banner', 'hero', 'header', '1920x600', 'wide'],
    badgeText: 'Hero Banner',
    defaultConfig: {
      backgroundColor: '#1E1B4B',
      gradientCss: 'linear-gradient(95deg, #111625 0%, #4C1D95 55%, #6E56CF 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#38BDF8',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'hero-eyebrow',
          type: 'badge',
          name: 'Campaign Eyebrow',
          xPercent: 5,
          yPercent: 18,
          widthPercent: 18,
          heightPercent: 12,
          borderRadius: 99,
          fill: '#38BDF8',
          text: 'SEASONAL LAUNCH',
          color: '#0F172A',
          fontSize: 12,
          fontWeight: 800,
          brandRole: 'secondary'
        },
        {
          id: 'hero-headline',
          type: 'text',
          name: 'Hero Campaign Title',
          xPercent: 5,
          yPercent: 34,
          widthPercent: 52,
          heightPercent: 28,
          text: 'Launch Smarter Creative Campaigns Today',
          fontSize: 34,
          fontWeight: 900,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'hero-cta',
          type: 'badge',
          name: 'Hero CTA Button',
          xPercent: 5,
          yPercent: 68,
          widthPercent: 18,
          heightPercent: 16,
          borderRadius: 10,
          fill: '#FFFFFF',
          text: 'Explore Now',
          color: '#1E1B4B',
          fontSize: 14,
          fontWeight: 800
        },
        {
          id: 'hero-visual',
          type: 'image-placeholder',
          name: 'Wide Visual Showcase',
          xPercent: 62,
          yPercent: 12,
          widthPercent: 33,
          heightPercent: 76,
          borderRadius: 16,
          fill: 'rgba(255,255,255,0.12)',
          stroke: 'rgba(255,255,255,0.35)'
        }
      ]
    },
    metadata: {
      platform: 'Web & Email Header',
      recommendedFormat: 'PNG',
      dpiHint: '1920x600 Retina Web',
      safeAreaNote: 'Keep primary copy left-aligned within inner 1200px container.',
      useCase: 'Landing page hero strips, Shopify headers, and newsletter banners.'
    }
  },
  {
    id: 'mkt-product-advertisement',
    name: 'Product Advertisement',
    category: 'marketing',
    categories: ['marketing', 'advertising'],
    width: 1080,
    height: 1350,
    aspectLabel: '4:5 Portrait Ad',
    description: 'High-converting 4:5 vertical showcase spotlighting product frame, key spec callout, and price badge.',
    tags: ['product ad', 'portrait', 'ecommerce', 'showcase'],
    badgeText: 'Product 4:5',
    defaultConfig: {
      backgroundColor: '#F8FAFC',
      gradientCss: 'linear-gradient(180deg, #FFFFFF 0%, #E0E7FF 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#10B981',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'prod-brand',
          type: 'brand-logo',
          name: 'Brand Logo Header',
          xPercent: 36,
          yPercent: 6,
          widthPercent: 28,
          heightPercent: 7,
          text: 'BRAND STUDIO',
          color: '#6E56CF',
          fontSize: 15,
          fontWeight: 800,
          brandRole: 'logo'
        },
        {
          id: 'prod-image',
          type: 'image-placeholder',
          name: 'Product Studio Image',
          xPercent: 12,
          yPercent: 16,
          widthPercent: 76,
          heightPercent: 48,
          borderRadius: 20,
          fill: '#E2E8F0',
          stroke: '#CBD5E1'
        },
        {
          id: 'prod-title',
          type: 'text',
          name: 'Product Headline',
          xPercent: 10,
          yPercent: 69,
          widthPercent: 80,
          heightPercent: 12,
          text: 'Flagship Edition — Crafted For Daily Performance',
          fontSize: 26,
          fontWeight: 800,
          color: '#0F172A',
          textAlign: 'center',
          brandRole: 'heading'
        },
        {
          id: 'prod-cta',
          type: 'badge',
          name: 'Shop Now Pill',
          xPercent: 28,
          yPercent: 84,
          widthPercent: 44,
          heightPercent: 8,
          borderRadius: 99,
          fill: '#6E56CF',
          text: 'Shop Collection • 20% Off',
          color: '#FFFFFF',
          fontSize: 14,
          fontWeight: 700,
          brandRole: 'primary'
        }
      ]
    },
    metadata: {
      platform: 'Paid Social & Catalog',
      recommendedFormat: 'PNG',
      dpiHint: '1080x1350 (Maximized Mobile Feed Real Estate)',
      safeAreaNote: '4:5 vertical occupies 25% more viewport height on mobile feeds than 1:1.',
      useCase: 'DTC product launches, feature highlights, and retargeting ads.'
    }
  },
  {
    id: 'mkt-sale-promotion',
    name: 'Sale Promotion',
    category: 'marketing',
    categories: ['marketing', 'social', 'banners'],
    width: 1080,
    height: 1080,
    aspectLabel: '1:1 Promo Tile',
    description: 'Bold discount burst template built for flash sales, seasonal promos, and coupon codes.',
    tags: ['sale', 'discount', 'flash promo', 'offer', 'retail'],
    badgeText: 'Flash Sale',
    defaultConfig: {
      backgroundColor: '#7C3AED',
      gradientCss: 'linear-gradient(135deg, #4C1D95 0%, #6E56CF 52%, #EC4899 100%)',
      accentColor: '#FACC15',
      secondaryColor: '#EC4899',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'sale-badge',
          type: 'badge',
          name: 'Urgency Banner',
          xPercent: 26,
          yPercent: 12,
          widthPercent: 48,
          heightPercent: 9,
          borderRadius: 99,
          fill: '#FACC15',
          text: '48-HOUR FLASH SALE',
          color: '#111625',
          fontSize: 13,
          fontWeight: 900
        },
        {
          id: 'sale-big',
          type: 'text',
          name: 'Discount Offer',
          xPercent: 10,
          yPercent: 28,
          widthPercent: 80,
          heightPercent: 26,
          text: 'UP TO 40% OFF',
          fontSize: 54,
          fontWeight: 900,
          color: '#FFFFFF',
          textAlign: 'center',
          brandRole: 'heading'
        },
        {
          id: 'sale-sub',
          type: 'text',
          name: 'Promo Code Detail',
          xPercent: 14,
          yPercent: 58,
          widthPercent: 72,
          heightPercent: 12,
          text: 'Use Code: ZUNME40 at checkout',
          fontSize: 20,
          fontWeight: 700,
          color: '#FDE68A',
          textAlign: 'center',
          brandRole: 'body'
        },
        {
          id: 'sale-cta',
          type: 'badge',
          name: 'Claim Offer CTA',
          xPercent: 30,
          yPercent: 76,
          widthPercent: 40,
          heightPercent: 10,
          borderRadius: 12,
          fill: '#FFFFFF',
          text: 'Claim Offer Now',
          color: '#4C1D95',
          fontSize: 16,
          fontWeight: 800
        }
      ]
    },
    metadata: {
      platform: 'Multi-Channel Promo',
      recommendedFormat: 'PNG',
      dpiHint: '1080x1080 Web & Social',
      safeAreaNote: 'Keep promo code clear and high contrast.',
      useCase: 'Black Friday, holiday campaigns, and limited-time retail offers.'
    }
  },
  {
    id: 'mkt-business-poster',
    name: 'Business Marketing Poster',
    category: 'marketing',
    categories: ['marketing'],
    width: 1240,
    height: 1754,
    aspectLabel: 'A4 Portrait',
    description: 'Clean executive flyer & event poster with structured header, image block, and agenda footer.',
    tags: ['poster', 'flyer', 'a4', 'print', 'event', 'business'],
    badgeText: 'A4 Poster',
    defaultConfig: {
      backgroundColor: '#FFFFFF',
      gradientCss: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)',
      accentColor: '#6E56CF',
      secondaryColor: '#0EA5E9',
      fontHeading: 'Inter',
      fontBody: 'Inter',
      elements: [
        {
          id: 'poster-header',
          type: 'shape',
          name: 'Top Editorial Band',
          xPercent: 0,
          yPercent: 0,
          widthPercent: 100,
          heightPercent: 22,
          fill: '#111625',
          brandRole: 'primary'
        },
        {
          id: 'poster-title',
          type: 'text',
          name: 'Event / Flyer Title',
          xPercent: 8,
          yPercent: 6,
          widthPercent: 84,
          heightPercent: 12,
          text: 'Annual Innovation & Growth Summit',
          fontSize: 28,
          fontWeight: 900,
          color: '#FFFFFF',
          textAlign: 'left',
          brandRole: 'heading'
        },
        {
          id: 'poster-image',
          type: 'image-placeholder',
          name: 'Keynote Visual Zone',
          xPercent: 8,
          yPercent: 27,
          widthPercent: 84,
          heightPercent: 34,
          borderRadius: 16,
          fill: '#E2E8F0',
          stroke: '#CBD5E1'
        },
        {
          id: 'poster-details',
          type: 'text',
          name: 'Key Highlights Block',
          xPercent: 8,
          yPercent: 66,
          widthPercent: 84,
          heightPercent: 18,
          text: 'Date • Location • Reserve Your Seat Online',
          fontSize: 18,
          fontWeight: 700,
          color: '#1E293B',
          textAlign: 'left',
          brandRole: 'body'
        },
        {
          id: 'poster-footer-bar',
          type: 'badge',
          name: 'Registration CTA',
          xPercent: 8,
          yPercent: 87,
          widthPercent: 42,
          heightPercent: 6,
          borderRadius: 10,
          fill: '#0EA5E9',
          text: 'Register At yourbrand.com',
          color: '#FFFFFF',
          fontSize: 14,
          fontWeight: 700,
          brandRole: 'secondary'
        }
      ]
    },
    metadata: {
      platform: 'Print & Digital Flyer',
      recommendedFormat: 'PDF',
      dpiHint: '150-300 DPI A4 Standard',
      safeAreaNote: 'A4 ratio (1:1.414) prints cleanly without cropping.',
      useCase: 'Webinars, workshops, B2B event flyers, and downloadable brochures.'
    }
  }
];

export function buildCustomDefaultConfig(
  width: number,
  height: number,
  brand?: AppliedBrandKit | null
): DesignTemplateDefaultConfig {
  const primary = brand?.primaryColor || '#6E56CF';
  const secondary = brand?.secondaryColor || '#0EA5E9';
  const headingFont = brand?.headingFont || 'Inter';
  const bodyFont = brand?.bodyFont || 'Inter';

  return {
    backgroundColor: '#FFFFFF',
    gradientCss: `linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)`,
    accentColor: primary,
    secondaryColor: secondary,
    fontHeading: headingFont,
    fontBody: bodyFont,
    elements: [
      {
        id: 'custom-accent-bar',
        type: 'shape',
        name: 'Accent Header Strip',
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100,
        heightPercent: 10,
        fill: primary,
        brandRole: 'primary'
      },
      {
        id: 'custom-heading',
        type: 'text',
        name: 'Primary Heading',
        xPercent: 10,
        yPercent: 34,
        widthPercent: 80,
        heightPercent: 18,
        text: brand?.brandName ? `${brand.brandName} Custom Canvas` : `Custom Design (${width} x ${height})`,
        fontSize: 30,
        fontWeight: 800,
        color: '#111625',
        textAlign: 'center',
        brandRole: 'heading'
      },
      {
        id: 'custom-sub',
        type: 'text',
        name: 'Subheadline Copy',
        xPercent: 14,
        yPercent: 56,
        widthPercent: 72,
        heightPercent: 12,
        text: brand?.tagline || 'Ready for layers, typography, AI artwork, and export.',
        fontSize: 16,
        fontWeight: 500,
        color: '#475569',
        textAlign: 'center',
        brandRole: 'body'
      }
    ]
  };
}

export function applyBrandKitToConfig(
  baseConfig: DesignTemplateDefaultConfig,
  brand: AppliedBrandKit | null
): DesignTemplateDefaultConfig {
  if (!brand) return baseConfig;

  const updatedElements = baseConfig.elements.map((el) => {
    const next = { ...el };

    if (el.brandRole === 'primary') {
      next.fill = brand.primaryColor;
    } else if (el.brandRole === 'secondary') {
      next.fill = brand.secondaryColor;
      if (el.type === 'text') {
        next.color = brand.secondaryColor;
      }
    } else if (el.brandRole === 'heading') {
      next.fontFamily = brand.headingFont;
      if (el.id === 'logo-wordmark' && brand.brandName) {
        next.text = brand.brandName.toUpperCase();
      }
    } else if (el.brandRole === 'body') {
      next.fontFamily = brand.bodyFont;
    } else if (el.brandRole === 'logo') {
      if (brand.brandName && !brand.logoUrl) {
        next.text = el.id === 'logo-slot' ? brand.brandName.charAt(0).toUpperCase() : brand.brandName.toUpperCase();
      }
    }

    return next;
  });

  return {
    ...baseConfig,
    accentColor: brand.primaryColor,
    secondaryColor: brand.secondaryColor,
    fontHeading: brand.headingFont,
    fontBody: brand.bodyFont,
    elements: updatedElements
  };
}

export const ALL_STUDIO_TEMPLATES: DesignTemplate[] = [
  ...DESIGN_TEMPLATES,
  ...ADVERTISING_TEMPLATES
];
