import React, { useMemo } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { AppliedBrandKit, DesignTemplateDefaultConfig } from '../../types/designTypes';
import { applyBrandKitToConfig } from '../../data/designTemplatesData';
import { useResolvedBrandMedia } from './branding/useResolvedBrandMedia';

interface DesignTemplateThumbnailProps {
  width: number;
  height: number;
  config: DesignTemplateDefaultConfig;
  appliedBrand?: AppliedBrandKit | null;
  maxWidth?: number;
  maxHeight?: number;
}

export const DesignTemplateThumbnail: React.FC<DesignTemplateThumbnailProps> = ({
  width,
  height,
  config,
  appliedBrand = null,
  maxWidth = 220,
  maxHeight = 148
}) => {
  const resolvedLogoUrl = useResolvedBrandMedia(appliedBrand?.logoUrl);

  const hydratedConfig = useMemo(
    () => applyBrandKitToConfig(config, appliedBrand),
    [config, appliedBrand]
  );

  // Compute exact proportional frame dimensions fitting within bounding box
  const safeW = Math.max(width, 1);
  const safeH = Math.max(height, 1);
  const scale = Math.min(maxWidth / safeW, maxHeight / safeH);
  const frameW = Math.max(Math.round(safeW * scale), 44);
  const frameH = Math.max(Math.round(safeH * scale), 36);
  const fontScale = Math.max(Math.min(frameW / 240, 1.35), 0.35);

  const showBrandImageLogo = Boolean(resolvedLogoUrl);

  return (
    <div
      className="design-mini-artboard"
      style={{
        width: `${frameW}px`,
        height: `${frameH}px`,
        background: hydratedConfig.gradientCss || hydratedConfig.backgroundColor
      }}
      aria-label={`Preview frame ${width} by ${height}`}
    >
      {hydratedConfig.elements.map((el) => {
        const baseStyle: React.CSSProperties = {
          position: 'absolute',
          left: `${el.xPercent}%`,
          top: `${el.yPercent}%`,
          width: `${el.widthPercent}%`,
          height: `${el.heightPercent}%`,
          opacity: el.opacity ?? 1,
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          boxSizing: 'border-box',
          overflow: 'hidden'
        };

        if (el.type === 'shape') {
          return (
            <div
              key={el.id}
              style={{
                ...baseStyle,
                backgroundColor: el.fill || hydratedConfig.accentColor,
                borderRadius: el.borderRadius ? `${Math.round(el.borderRadius * fontScale)}px` : undefined,
                border: el.stroke ? `1px solid ${el.stroke}` : undefined
              }}
            />
          );
        }

        if (el.type === 'badge') {
          return (
            <div
              key={el.id}
              style={{
                ...baseStyle,
                backgroundColor: el.fill || hydratedConfig.accentColor,
                color: el.color || '#FFFFFF',
                borderRadius: el.borderRadius ? `${Math.round(el.borderRadius * fontScale)}px` : '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 4px',
                fontSize: `${Math.max(Math.round((el.fontSize || 12) * fontScale * 0.65), 6)}px`,
                fontWeight: el.fontWeight || 700,
                fontFamily: el.fontFamily || hydratedConfig.fontHeading,
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis'
              }}
            >
              {el.text}
            </div>
          );
        }

        if (el.type === 'image-placeholder') {
          return (
            <div
              key={el.id}
              style={{
                ...baseStyle,
                background: el.fill || 'rgba(148, 163, 184, 0.2)',
                border: `1.5px dashed ${el.stroke || 'rgba(148, 163, 184, 0.6)'}`,
                borderRadius: el.borderRadius ? `${Math.round(el.borderRadius * fontScale)}px` : '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: el.stroke || '#94A3B8'
              }}
            >
              <ImageIcon size={Math.max(Math.round(18 * fontScale), 10)} />
            </div>
          );
        }

        if (el.type === 'brand-logo') {
          if (showBrandImageLogo) {
            return (
              <div
                key={el.id}
                style={{
                  ...baseStyle,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <img
                  src={resolvedLogoUrl}
                  alt={appliedBrand?.brandName || 'Brand Logo'}
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>
            );
          }
          return (
            <div
              key={el.id}
              style={{
                ...baseStyle,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: el.color || hydratedConfig.accentColor,
                fontSize: `${Math.max(Math.round((el.fontSize || 16) * fontScale * 0.72), 7)}px`,
                fontWeight: el.fontWeight || 800,
                fontFamily: el.fontFamily || hydratedConfig.fontHeading,
                letterSpacing: '0.04em'
              }}
            >
              {el.text || 'LOGO'}
            </div>
          );
        }

        return (
          <div
            key={el.id}
            style={{
              ...baseStyle,
              color: el.color || '#111625',
              fontSize: `${Math.max(Math.round((el.fontSize || 22) * fontScale * 0.52), 7)}px`,
              fontWeight: el.fontWeight || 700,
              fontFamily: el.fontFamily || hydratedConfig.fontHeading,
              textAlign: el.textAlign || 'left',
              lineHeight: 1.15,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical'
            }}
          >
            {el.text}
          </div>
        );
      })}
    </div>
  );
};
