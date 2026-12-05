import React, { useState, useRef } from 'react';
import { RotateCw, Image as ImageIcon } from 'lucide-react';
import {
  AppliedBrandKit,
  DesignElementConfig,
  EditableDesignDocument
} from '../../../types/designTypes';
import { useResolvedBrandMedia } from '../branding/useResolvedBrandMedia';

interface CanvasImageViewProps {
  rawUrl?: string;
  alt: string;
  objectFit?: 'cover' | 'contain';
  cropX?: number;
  cropY?: number;
}

const CanvasImageView: React.FC<CanvasImageViewProps> = ({
  rawUrl,
  alt,
  objectFit = 'cover',
  cropX = 50,
  cropY = 50
}) => {
  const resolved = useResolvedBrandMedia(rawUrl);
  if (!resolved) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
        <ImageIcon size={32} />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      draggable={false}
      style={{
        width: '100%',
        height: '100%',
        objectFit,
        objectPosition: `${cropX}% ${cropY}%`,
        display: 'block',
        pointerEvents: 'none'
      }}
    />
  );
};

interface DesignCanvasStageProps {
  doc: EditableDesignDocument;
  appliedBrand: AppliedBrandKit | null;
  selectedIds: string[];
  zoom: number;
  panMode?: boolean;
  showGrid?: boolean;
  snapToGrid?: boolean;
  onSelectElements: (ids: string[]) => void;
  onCommitElementsChange: (nextElements: DesignElementConfig[], recordHistory?: boolean) => void;
}

export const DesignCanvasStage: React.FC<DesignCanvasStageProps> = ({
  doc,
  appliedBrand,
  selectedIds,
  zoom,
  panMode = false,
  showGrid = false,
  snapToGrid = false,
  onSelectElements,
  onCommitElementsChange
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [snapGuides, setSnapGuides] = useState<{ v: number | null; h: number | null }>({ v: null, h: null });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const bgResolved = useResolvedBrandMedia(doc.backgroundImageUrl);
  const textScale = Math.max(doc.width / 720, 0.75);

  const handleViewportPanStart = (e: React.PointerEvent) => {
    if (editingId) commitInlineText(editingId);
    onSelectElements([]);

    if (!panMode && e.button !== 1) return;
    const scroller = scrollRef.current;
    if (!scroller) return;

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initScrollLeft = scroller.scrollLeft;
    const initScrollTop = scroller.scrollTop;

    const onMove = (ev: PointerEvent) => {
      scroller.scrollLeft = initScrollLeft - (ev.clientX - startX);
      scroller.scrollTop = initScrollTop - (ev.clientY - startY);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleElementPointerDown = (e: React.PointerEvent, el: DesignElementConfig) => {
    if (panMode || e.button === 1) return; // Allow panning smoothly even over elements
    e.stopPropagation();
    if (editingId === el.id) return;

    let activeIds: string[];
    if (e.shiftKey) {
      activeIds = selectedIds.includes(el.id)
        ? selectedIds.filter((id) => id !== el.id)
        : [...selectedIds, el.id];
    } else if (el.groupId && !selectedIds.includes(el.id)) {
      activeIds = doc.elements.filter((item) => item.groupId === el.groupId).map((item) => item.id);
    } else if (!selectedIds.includes(el.id)) {
      activeIds = [el.id];
    } else {
      activeIds = selectedIds;
    }

    onSelectElements(activeIds);
    if (el.locked) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const startSnapshot = doc.elements.map((item) => ({ ...item }));
    let latestElements = startSnapshot;
    let didMove = false;

    const onMove = (moveEvt: PointerEvent) => {
      const dxPct = ((moveEvt.clientX - startX) / (doc.width * zoom)) * 100;
      const dyPct = ((moveEvt.clientY - startY) / (doc.height * zoom)) * 100;
      if (Math.abs(moveEvt.clientX - startX) > 2 || Math.abs(moveEvt.clientY - startY) > 2) {
        didMove = true;
      }

      let vGuide: number | null = null;
      let hGuide: number | null = null;

      latestElements = startSnapshot.map((item) => {
        if (!activeIds.includes(item.id) || item.locked) return item;
        let nextX = Math.round((item.xPercent + dxPct) * 10) / 10;
        let nextY = Math.round((item.yPercent + dyPct) * 10) / 10;

        if (snapToGrid) {
          nextX = Math.round(nextX / 2.5) * 2.5;
          nextY = Math.round(nextY / 2.5) * 2.5;
        }

        if (activeIds.length === 1) {
          const centerX = nextX + item.widthPercent / 2;
          const rightX = nextX + item.widthPercent;
          const centerY = nextY + item.heightPercent / 2;
          const bottomY = nextY + item.heightPercent;

          if (Math.abs(centerX - 50) < 1.3) {
            nextX = 50 - item.widthPercent / 2;
            vGuide = 50;
          } else if (Math.abs(nextX) < 1.2) {
            nextX = 0;
            vGuide = 0;
          } else if (Math.abs(rightX - 100) < 1.2) {
            nextX = 100 - item.widthPercent;
            vGuide = 100;
          }

          if (Math.abs(centerY - 50) < 1.3) {
            nextY = 50 - item.heightPercent / 2;
            hGuide = 50;
          } else if (Math.abs(nextY) < 1.2) {
            nextY = 0;
            hGuide = 0;
          } else if (Math.abs(bottomY - 100) < 1.2) {
            nextY = 100 - item.heightPercent;
            hGuide = 100;
          }
        }

        return { ...item, xPercent: Math.round(nextX * 10) / 10, yPercent: Math.round(nextY * 10) / 10 };
      });

      setSnapGuides({ v: vGuide, h: hGuide });
      onCommitElementsChange(latestElements, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setSnapGuides({ v: null, h: null });
      if (didMove) {
        // Restore pre-drag snapshot briefly into history via final committed payload
        onCommitElementsChange(latestElements, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    el: DesignElementConfig,
    dir: 'nw' | 'ne' | 'se' | 'sw' | 'n' | 's' | 'e' | 'w'
  ) => {
    e.stopPropagation();
    if (el.locked) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...el };
    const startSnapshot = doc.elements.map((item) => ({ ...item }));
    let latestElements = startSnapshot;
    let didResize = false;

    const onMove = (moveEvt: PointerEvent) => {
      const dxPct = ((moveEvt.clientX - startX) / (doc.width * zoom)) * 100;
      const dyPct = ((moveEvt.clientY - startY) / (doc.height * zoom)) * 100;
      didResize = true;

      let x = orig.xPercent;
      let y = orig.yPercent;
      let w = orig.widthPercent;
      let h = orig.heightPercent;

      if (dir.includes('e')) w = Math.max(3, orig.widthPercent + dxPct);
      if (dir.includes('s')) h = Math.max(3, orig.heightPercent + dyPct);
      if (dir.includes('w')) {
        const nextW = Math.max(3, orig.widthPercent - dxPct);
        x = orig.xPercent + (orig.widthPercent - nextW);
        w = nextW;
      }
      if (dir.includes('n')) {
        const nextH = Math.max(3, orig.heightPercent - dyPct);
        y = orig.yPercent + (orig.heightPercent - nextH);
        h = nextH;
      }

      latestElements = startSnapshot.map((item) =>
        item.id === el.id
          ? {
              ...item,
              xPercent: Math.round(x * 10) / 10,
              yPercent: Math.round(y * 10) / 10,
              widthPercent: Math.round(w * 10) / 10,
              heightPercent: Math.round(h * 10) / 10
            }
          : item
      );
      onCommitElementsChange(latestElements, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (didResize) {
        onCommitElementsChange(latestElements, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleRotatePointerDown = (e: React.PointerEvent, el: DesignElementConfig) => {
    e.stopPropagation();
    if (el.locked || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const cx = rect.left + ((el.xPercent + el.widthPercent / 2) / 100) * rect.width;
    const cy = rect.top + ((el.yPercent + el.heightPercent / 2) / 100) * rect.height;
    const startSnapshot = doc.elements.map((item) => ({ ...item }));
    let latestElements = startSnapshot;
    let didRotate = false;

    const onMove = (moveEvt: PointerEvent) => {
      didRotate = true;
      const angle = (Math.atan2(moveEvt.clientY - cy, moveEvt.clientX - cx) * 180) / Math.PI + 90;
      const deg = Math.round(angle % 360);
      latestElements = startSnapshot.map((item) =>
        item.id === el.id ? { ...item, rotation: deg } : item
      );
      onCommitElementsChange(latestElements, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (didRotate) {
        onCommitElementsChange(latestElements, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const commitInlineText = (elId: string) => {
    const nextElements = doc.elements.map((item) =>
      item.id === elId ? { ...item, text: editingText } : item
    );
    onCommitElementsChange(nextElements, true);
    setEditingId(null);
  };

  const singleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const handleScaleAdjust = 1 / Math.max(zoom, 0.25);

  return (
    <div
      ref={scrollRef}
      className="design-canvas-scroll"
      style={{ cursor: panMode ? 'grab' : 'default' }}
      onPointerDown={handleViewportPanStart}
    >
      <div
        style={{
          width: `${Math.round(doc.width * zoom)}px`,
          height: `${Math.round(doc.height * zoom)}px`,
          position: 'relative',
          flexShrink: 0
        }}
      >
        <div
          ref={stageRef}
          className={`design-artboard-frame ${doc.transparentBg ? 'design-artboard-checkerboard' : ''}`}
          style={{
            width: `${doc.width}px`,
            height: `${doc.height}px`,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            background: doc.transparentBg
              ? undefined
              : doc.gradientCss || doc.backgroundColor || '#FFFFFF'
          }}
        >
          {bgResolved && (
            <img
              src={bgResolved}
              alt="Canvas background"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                pointerEvents: 'none'
              }}
            />
          )}

          {showGrid && <div className="design-artboard-grid-overlay" />}
          {snapGuides.v !== null && (
            <div className="design-snap-guide-v" style={{ left: `${snapGuides.v}%` }} />
          )}
          {snapGuides.h !== null && (
            <div className="design-snap-guide-h" style={{ top: `${snapGuides.h}%` }} />
          )}

          {doc.elements.map((el, index) => {
            if (el.visible === false) return null;
            const isSelected = selectedIds.includes(el.id);
            const showTransformBox = singleSelectedId === el.id && !el.locked && editingId !== el.id && !panMode;

            return (
              <div
                key={el.id}
                className={`design-element-wrapper ${isSelected ? 'selected' : ''}`}
                style={{
                  left: `${el.xPercent}%`,
                  top: `${el.yPercent}%`,
                  width: `${el.widthPercent}%`,
                  height: `${el.heightPercent}%`,
                  zIndex: index + 1,
                  opacity: el.opacity ?? 1,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  cursor: panMode ? 'grab' : el.locked ? 'not-allowed' : 'move'
                }}
                onPointerDown={(e) => handleElementPointerDown(e, el)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (el.locked || panMode) return;
                  if (el.type === 'text' || el.type === 'badge' || (el.type === 'brand-logo' && !el.imageUrl)) {
                    setEditingId(el.id);
                    setEditingText(el.text || '');
                  }
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    boxShadow: el.shadowBlur
                      ? `0 ${Math.round(el.shadowBlur / 3)}px ${el.shadowBlur}px ${el.shadowColor || 'rgba(15,23,42,0.22)'}`
                      : undefined,
                    overflow: el.type === 'text' ? 'visible' : 'hidden',
                    borderRadius:
                      el.shapeKind === 'circle'
                        ? '9999px'
                        : el.shapeKind === 'pill'
                          ? '9999px'
                          : el.borderRadius !== undefined
                            ? `${el.borderRadius}px`
                            : undefined
                  }}
                >
                  {el.type === 'shape' && el.shapeKind === 'triangle' && (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }}>
                      <polygon
                        points="50,2 98,98 2,98"
                        fill={el.fill || doc.accentColor}
                        stroke={el.stroke || 'none'}
                        strokeWidth={el.strokeWidth ?? 0}
                      />
                    </svg>
                  )}

                  {el.type === 'shape' && el.shapeKind === 'star' && (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }}>
                      <polygon
                        points="50,3 63,36 98,38 71,60 80,95 50,76 20,95 29,60 2,38 37,36"
                        fill={el.fill || doc.accentColor}
                        stroke={el.stroke || 'none'}
                        strokeWidth={el.strokeWidth ?? 0}
                      />
                    </svg>
                  )}

                  {el.type === 'shape' && el.shapeKind !== 'triangle' && el.shapeKind !== 'star' && (
                    <div
                      style={{
                        width: '100%',
                        height: el.shapeKind === 'line' ? '4px' : '100%',
                        marginTop: el.shapeKind === 'line' ? 'calc(50% - 2px)' : undefined,
                        backgroundColor: el.fill || doc.accentColor,
                        border: el.stroke ? `${el.strokeWidth ?? 2}px solid ${el.stroke}` : undefined,
                        borderRadius: 'inherit'
                      }}
                    />
                  )}

                  {(el.type === 'image' || el.type === 'image-placeholder') && (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        background: el.fill || 'rgba(148, 163, 184, 0.16)',
                        border: el.imageUrl
                          ? el.stroke
                            ? `${el.strokeWidth ?? 2}px solid ${el.stroke}`
                            : undefined
                          : `2px dashed ${el.stroke || '#94A3B8'}`,
                        borderRadius: 'inherit',
                        overflow: 'hidden'
                      }}
                    >
                      <CanvasImageView
                        rawUrl={el.imageUrl}
                        alt={el.name}
                        objectFit={el.objectFit || 'cover'}
                        cropX={el.cropX ?? 50}
                        cropY={el.cropY ?? 50}
                      />
                    </div>
                  )}

                  {el.type === 'brand-logo' && (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: el.textAlign || 'center'
                      }}
                    >
                      {el.imageUrl || appliedBrand?.logoUrl ? (
                        <CanvasImageView
                          rawUrl={el.imageUrl || appliedBrand?.logoUrl}
                          alt={appliedBrand?.brandName || 'Brand Logo'}
                          objectFit="contain"
                        />
                      ) : (
                        <span
                          style={{
                            fontFamily: el.fontFamily || doc.fontHeading,
                            fontSize: `${Math.round((el.fontSize || 18) * (doc.width / 800))}px`,
                            fontWeight: el.fontWeight || 800,
                            fontStyle: el.fontStyle || 'normal',
                            color: el.color || doc.accentColor
                          }}
                        >
                          {el.text || appliedBrand?.brandName || 'BRAND'}
                        </span>
                      )}
                    </div>
                  )}

                  {el.type === 'badge' && (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        backgroundColor: el.fill || doc.accentColor,
                        color: el.color || '#FFFFFF',
                        border: el.stroke ? `${el.strokeWidth ?? 2}px solid ${el.stroke}` : undefined,
                        borderRadius: 'inherit',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 14px',
                        boxSizing: 'border-box',
                        fontFamily: el.fontFamily || doc.fontHeading,
                        fontSize: `${Math.round((el.fontSize || 14) * textScale)}px`,
                        fontWeight: el.fontWeight || 700,
                        fontStyle: el.fontStyle || 'normal',
                        textTransform: el.textTransform || 'none',
                        textAlign: 'center'
                      }}
                    >
                      {editingId === el.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onBlur={() => commitInlineText(el.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineText(el.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            color: 'inherit',
                            font: 'inherit',
                            textAlign: 'center'
                          }}
                        />
                      ) : (
                        el.text
                      )}
                    </div>
                  )}

                  {el.type === 'text' && (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        backgroundColor: el.fill && el.fill !== 'transparent' ? el.fill : undefined,
                        borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                        padding: el.fill && el.fill !== 'transparent' ? '6px 10px' : undefined,
                        boxSizing: 'border-box',
                        fontFamily: el.fontFamily || (el.brandRole === 'body' ? doc.fontBody : doc.fontHeading),
                        fontSize: `${Math.round((el.fontSize || 28) * textScale)}px`,
                        fontWeight: el.fontWeight || 700,
                        fontStyle: el.fontStyle || 'normal',
                        textTransform: el.textTransform || 'none',
                        color: el.color || '#111625',
                        textAlign: el.textAlign || 'left',
                        lineHeight: el.lineHeight || 1.2,
                        letterSpacing: el.letterSpacing ? `${el.letterSpacing}px` : undefined,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                      }}
                    >
                      {editingId === el.id ? (
                        <textarea
                          autoFocus
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onBlur={() => commitInlineText(el.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          style={{
                            width: '100%',
                            height: '100%',
                            background: 'rgba(255,255,255,0.12)',
                            border: 'none',
                            outline: 'none',
                            resize: 'none',
                            color: 'inherit',
                            font: 'inherit',
                            textAlign: 'inherit',
                            lineHeight: 'inherit',
                            letterSpacing: 'inherit'
                          }}
                        />
                      ) : (
                        el.text
                      )}
                    </div>
                  )}
                </div>

                {showTransformBox && (
                  <>
                    <div
                      className="design-rotate-handle"
                      style={{ transform: `translateX(-50%) scale(${handleScaleAdjust})` }}
                      onPointerDown={(e) => handleRotatePointerDown(e, el)}
                      title="Drag to rotate element"
                    >
                      <RotateCw size={12} />
                    </div>

                    {(
                      [
                        { dir: 'nw', style: { top: -7, left: -7, cursor: 'nwse-resize' } },
                        { dir: 'n', style: { top: -7, left: '50%', marginLeft: -7, cursor: 'ns-resize' } },
                        { dir: 'ne', style: { top: -7, right: -7, cursor: 'nesw-resize' } },
                        { dir: 'e', style: { top: '50%', right: -7, marginTop: -7, cursor: 'ew-resize' } },
                        { dir: 'se', style: { bottom: -7, right: -7, cursor: 'nwse-resize' } },
                        { dir: 's', style: { bottom: -7, left: '50%', marginLeft: -7, cursor: 'ns-resize' } },
                        { dir: 'sw', style: { bottom: -7, left: -7, cursor: 'nesw-resize' } },
                        { dir: 'w', style: { top: '50%', left: -7, marginTop: -7, cursor: 'ew-resize' } }
                      ] as const
                    ).map((h) => (
                      <div
                        key={h.dir}
                        className="design-resize-handle"
                        style={{
                          ...h.style,
                          transform: `scale(${handleScaleAdjust})`
                        }}
                        onPointerDown={(e) => handleResizePointerDown(e, el, h.dir)}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
