import React, { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import { NodeSelection } from '@tiptap/pm/state';
import { storageService } from '../../services/storageService';

type ResizeDir = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

const CORNER_HANDLES: ResizeDir[] = ['nw', 'ne', 'sw', 'se'];
const SIDE_HANDLES: ResizeDir[] = ['n', 's', 'e', 'w'];

/**
 * React NodeView for Tiptap CustomImage that resolves authenticated
 * `/api/attachments/:id/file` URLs via Bearer fetch, supports 8-handle resizing,
 * drag-and-drop repositioning via ProseMirror transactions, and image hyperlinks.
 */
export const AuthenticatedImageView: React.FC<NodeViewProps> = ({
  node,
  selected,
  updateAttributes,
  editor,
  getPos
}) => {
  const rawSrc = (node.attrs.src as string) || '';
  const alt = (node.attrs.alt as string) || '';
  const title = (node.attrs.title as string) || '';
  const attrWidth = (node.attrs.width as string) || '100%';
  const attrHeight = (node.attrs.height as string | null) || null;
  const align = (node.attrs.align as 'left' | 'center' | 'right') || 'center';
  const href = (node.attrs.href as string | null) || null;

  const attMatch = rawSrc.match(/\/api\/attachments\/([^/]+)\/file/);
  const attId = attMatch?.[1] || null;

  const [resolvedSrc, setResolvedSrc] = useState<string | null>(attId ? null : rawSrc);
  const [loading, setLoading] = useState<boolean>(Boolean(attId));
  const [error, setError] = useState<boolean>(false);

  const [liveWidthPx, setLiveWidthPx] = useState<number | null>(null);
  const [liveHeightPx, setLiveHeightPx] = useState<number | null>(null);
  const [liveBadgeH, setLiveBadgeH] = useState<number | null>(null);
  const [measuredDims, setMeasuredDims] = useState<{ w: number; h: number } | null>(null);
  const [isDraggingMove, setIsDraggingMove] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const aspectRef = useRef<number>(1.5);

  useEffect(() => {
    if (!attId) {
      setResolvedSrc(rawSrc);
      setLoading(false);
      setError(!rawSrc);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(false);

    storageService
      .fetchAttachmentBlob(attId)
      .then((blob) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setResolvedSrc(createdUrl);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setResolvedSrc(null);
        setLoading(false);
        setError(true);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [attId, rawSrc]);

  const syncMeasured = () => {
    const el = imgRef.current;
    if (!el) return;
    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
      aspectRef.current = el.naturalWidth / el.naturalHeight;
    }
    const w = Math.round(el.offsetWidth || el.getBoundingClientRect().width || 0);
    const h = Math.round(el.offsetHeight || el.getBoundingClientRect().height || 0);
    if (w > 0 && h > 0) {
      setMeasuredDims({ w, h });
    }
  };

  useEffect(() => {
    syncMeasured();
  }, [resolvedSrc, attrWidth, attrHeight, selected]);

  const selectThisImage = () => {
    if (!editor || typeof getPos !== 'function') return;
    const pos = getPos();
    if (typeof pos !== 'number') return;
    const tr = editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos));
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  const handleResizeStart = (dir: ResizeDir) => (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const imgEl = imgRef.current;
    const wrapEl = wrapperRef.current;
    if (!imgEl || !wrapEl) return;

    const containerMax = Math.max(200, wrapEl.offsetWidth || 600);
    const startW = Math.max(48, Math.round(imgEl.offsetWidth || 200));
    const startH = Math.max(36, Math.round(imgEl.offsetHeight || 150));
    const zoomScale = imgEl.getBoundingClientRect().width / Math.max(1, imgEl.offsetWidth) || 1;
    const ratio = startW / Math.max(1, startH);
    const startX = e.clientX;
    const startY = e.clientY;
    const isCorner = CORNER_HANDLES.includes(dir);

    let curW = startW;
    let curH = startH;

    document.body.classList.add('wp-resizing-table');

    const computeNext = (clientX: number, clientY: number, shiftKey: boolean) => {
      const dx = (clientX - startX) / zoomScale;
      const dy = (clientY - startY) / zoomScale;

      if (isCorner) {
        const signX = dir.includes('e') ? 1 : -1;
        const signY = dir.includes('s') ? 1 : -1;
        if (shiftKey) {
          // Shift + corner drag = free resize of both width and height
          const nextW = Math.max(48, Math.min(containerMax, Math.round(startW + dx * signX)));
          const nextH = Math.max(36, Math.min(1200, Math.round(startH + dy * signY)));
          curW = nextW;
          curH = nextH;
        } else {
          // Default corner drag = proportional scaling preserving aspect ratio
          const deltaFromX = dx * signX;
          const deltaFromY = dy * signY * ratio;
          const delta = Math.abs(deltaFromX) >= Math.abs(deltaFromY) ? deltaFromX : deltaFromY;
          const nextW = Math.max(48, Math.min(containerMax, Math.round(startW + delta)));
          const nextH = Math.max(36, Math.round(nextW / ratio));
          curW = nextW;
          curH = nextH;
        }
      } else if (dir === 'e' || dir === 'w') {
        // Horizontal side handle: change width ONLY, lock height at startH
        const sign = dir === 'e' ? 1 : -1;
        const nextW = Math.max(48, Math.min(containerMax, Math.round(startW + dx * sign)));
        curW = nextW;
        curH = startH;
      } else {
        // Vertical side handle: change height ONLY, lock width at startW
        const sign = dir === 's' ? 1 : -1;
        const nextH = Math.max(36, Math.min(1200, Math.round(startH + dy * sign)));
        curW = startW;
        curH = nextH;
      }

      setLiveWidthPx(curW);
      setLiveHeightPx(curH);
      setLiveBadgeH(curH);
    };

    const onMove = (ev: PointerEvent) => computeNext(ev.clientX, ev.clientY, ev.shiftKey);

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.classList.remove('wp-resizing-table');
      setLiveWidthPx(null);
      setLiveHeightPx(null);
      setLiveBadgeH(null);
      updateAttributes({
        width: `${curW}px`,
        height: `${curH}px`
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const openSafeUrl = (rawHref: string | null) => {
    if (!rawHref) return;
    const trimmed = rawHref.trim();
    if (/^(https?:|mailto:|tel:)/i.test(trimmed)) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    }
  };

  const handleImageMouseDown = (e: React.MouseEvent<HTMLImageElement>) => {
    if (e.button !== 0) return;
    // Ctrl/Cmd + Click opens attached hyperlink safely in new tab
    if ((e.ctrlKey || e.metaKey) && href) {
      e.preventDefault();
      e.stopPropagation();
      openSafeUrl(href);
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    selectThisImage();

    if (!editor || typeof getPos !== 'function') return;
    const imgPos = getPos();
    if (typeof imgPos !== 'number') return;

    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let dropTargetPos: number | null = null;
    let dropIndicatorEl: HTMLDivElement | null = null;

    const removeIndicator = () => {
      if (dropIndicatorEl && dropIndicatorEl.parentNode) {
        dropIndicatorEl.parentNode.removeChild(dropIndicatorEl);
      }
      dropIndicatorEl = null;
    };

    const onMove = (ev: MouseEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
        moved = true;
        setIsDraggingMove(true);
        document.body.classList.add('wp-resizing-table');
      }
      if (!moved) return;

      const coords = editor.view.posAtCoords({ left: ev.clientX, top: ev.clientY });
      if (!coords) return;
      const $pos = editor.state.doc.resolve(coords.pos);
      if ($pos.depth >= 1) {
        const blockStart = $pos.before(1);
        const blockEnd = $pos.after(1);
        const domNode = editor.view.nodeDOM(blockStart);
        if (domNode instanceof HTMLElement) {
          const r = domNode.getBoundingClientRect();
          const placeBefore = ev.clientY < r.top + r.height / 2;
          dropTargetPos = placeBefore ? blockStart : blockEnd;
          if (!dropIndicatorEl) {
            dropIndicatorEl = document.createElement('div');
            dropIndicatorEl.className = 'wp-image-drop-line';
            document.body.appendChild(dropIndicatorEl);
          }
          dropIndicatorEl.style.left = `${Math.round(r.left)}px`;
          dropIndicatorEl.style.width = `${Math.round(r.width)}px`;
          dropIndicatorEl.style.top = `${Math.round(placeBefore ? r.top : r.bottom)}px`;
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.classList.remove('wp-resizing-table');
      setIsDraggingMove(false);
      removeIndicator();

      if (!moved || dropTargetPos === null) return;
      const currentNode = editor.state.doc.nodeAt(imgPos);
      if (!currentNode) return;
      if (dropTargetPos === imgPos || dropTargetPos === imgPos + currentNode.nodeSize) return;

      const tr = editor.state.tr;
      const insertPos = dropTargetPos > imgPos ? dropTargetPos - currentNode.nodeSize : dropTargetPos;
      const clampedInsert = Math.max(0, Math.min(insertPos, tr.doc.content.size));
      tr.delete(imgPos, imgPos + currentNode.nodeSize);
      tr.insert(clampedInsert, currentNode);
      const finalPos = Math.max(0, Math.min(clampedInsert, tr.doc.content.size - currentNode.nodeSize));
      try {
        tr.setSelection(NodeSelection.create(tr.doc, finalPos));
      } catch {
        // leave default mapped selection if node boundary shifted
      }
      editor.view.dispatch(tr);
      editor.view.focus();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const displayWidth = liveWidthPx ? `${liveWidthPx}px` : attrWidth;
  const displayHeight = liveHeightPx ? `${liveHeightPx}px` : liveWidthPx ? 'auto' : attrHeight || 'auto';

  const frameJustification =
    align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';

  const badgeW = liveWidthPx || measuredDims?.w || 0;
  const badgeH = liveBadgeH || measuredDims?.h || 0;

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      className={`wp-image-node ${selected ? 'is-selected' : ''} ${isDraggingMove ? 'is-dragging' : ''}`}
      data-align={align}
      style={{
        display: 'flex',
        justifyContent: frameJustification,
        width: '100%',
        margin: '12px 0'
      }}
    >
      {loading ? (
        <div
          onClick={selectThisImage}
          style={{
            width: attrWidth,
            padding: '24px 16px',
            border: '1px dashed #CBD5E1',
            borderRadius: '8px',
            background: '#F8FAFC',
            color: '#64748B',
            fontSize: '12px',
            textAlign: 'center'
          }}
        >
          Loading image...
        </div>
      ) : error || !resolvedSrc ? (
        <div
          onClick={selectThisImage}
          style={{
            width: attrWidth,
            padding: '20px 16px',
            border: '1px dashed #FCA5A5',
            borderRadius: '8px',
            background: '#FEF2F2',
            color: '#B91C1C',
            fontSize: '12px',
            textAlign: 'center'
          }}
        >
          Image failed to load or is unauthorized.
        </div>
      ) : (
        <div
          className={`wp-image-frame ${selected ? 'selected' : ''}`}
          style={{
            width: displayWidth,
            maxWidth: '100%',
            position: 'relative',
            display: 'inline-block',
            lineHeight: 0
          }}
        >
          <img
            ref={imgRef}
            src={resolvedSrc}
            alt={alt}
            title={href ? `${title || alt || 'Image'} (${href} — Ctrl+Click to open)` : title}
            data-href={href || undefined}
            draggable={false}
            onLoad={syncMeasured}
            onError={() => setError(true)}
            onMouseDown={handleImageMouseDown}
            style={{
              width: '100%',
              height: displayHeight,
              display: 'block',
              margin: 0,
              borderRadius: '4px',
              cursor: isDraggingMove ? 'grabbing' : selected ? 'grab' : 'pointer',
              objectFit: attrHeight || liveHeightPx ? 'fill' : 'contain'
            }}
          />

          {href && (
            <button
              type="button"
              className="wp-image-link-pill wp-no-print"
              aria-label="Open Image Link"
              title={`Open ${href} in new tab`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openSafeUrl(href);
              }}
            >
              Link ↗
            </button>
          )}

          {selected && (
            <>
              <div className="wp-image-outline wp-no-print" />
              {badgeW > 0 && badgeH > 0 && (
                <div className="wp-image-dims-badge wp-no-print" aria-label="Image Dimensions">
                  {badgeW} × {badgeH} px
                </div>
              )}
              {[...CORNER_HANDLES, ...SIDE_HANDLES].map((dir) => (
                <span
                  key={dir}
                  role="presentation"
                  data-resize-handle={dir}
                  aria-label={`Resize image ${dir}`}
                  className={`wp-img-handle wp-img-handle-${dir} wp-no-print`}
                  onPointerDown={handleResizeStart(dir)}
                />
              ))}
            </>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
};
