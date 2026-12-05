import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, Image as ImageIcon, RefreshCw, AlertCircle, Clock, Sparkles, Edit3 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { DesignCategoryId, DesignProjectGalleryTab, EditableDesignDocument } from '../../types/designTypes';
import { DESIGN_CATEGORIES } from '../../data/designTemplatesData';
import { SavedLibraryItem } from '../../types';
import { DesignTemplateThumbnail } from './DesignTemplateThumbnail';

interface DesignProjectGalleryProps {
  activeCategory: DesignCategoryId;
  onStartFromScratch: () => void;
}

export const DesignProjectGallery: React.FC<DesignProjectGalleryProps> = ({
  activeCategory,
  onStartFromScratch
}) => {
  const navigate = useNavigate();
  const { libraryItems, isLibraryLoading, libraryError, refreshLibrary } = useApp();
  const [galleryTab, setGalleryTab] = useState<DesignProjectGalleryTab>('recent');
  const [galleryCategory, setGalleryCategory] = useState<DesignCategoryId>('all');
  const [blobMap, setBlobMap] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<string[]>([]);

  // Only read real persisted items from existing library_items source (DESIGN + IMAGE assets)
  const realDesignItems = useMemo<SavedLibraryItem[]>(() => {
    return libraryItems.filter(
      (item) => item.contentType === 'DESIGN' || item.contentType === 'IMAGE'
    );
  }, [libraryItems]);

  const effectiveFilter = galleryCategory !== 'all' ? galleryCategory : activeCategory;

  const filteredProjects = useMemo(() => {
    const sorted = [...realDesignItems].sort((a, b) => {
      const ta = new Date(b.updatedAt || b.createdAt).getTime() || 0;
      const tb = new Date(a.updatedAt || a.createdAt).getTime() || 0;
      return ta - tb;
    });

    const scopedByCategory =
      effectiveFilter === 'all'
        ? sorted
        : sorted.filter((item) => {
            const meta = (
              item.sourceMetadata && !Array.isArray(item.sourceMetadata)
                ? item.sourceMetadata
                : {}
            ) as Record<string, unknown>;
            const metaCat = String(meta.category || '').toLowerCase();
            const tagsLower = (item.tags || []).map((t) => t.toLowerCase());
            return metaCat === effectiveFilter || tagsLower.includes(effectiveFilter);
          });

    return galleryTab === 'recent' ? scopedByCategory.slice(0, 6) : scopedByCategory;
  }, [realDesignItems, effectiveFilter, galleryTab]);

  // Fetch authenticated blobs for protected /api/images/file/ thumbnails
  useEffect(() => {
    let active = true;
    const itemsNeedingBlob = filteredProjects.filter((item) => {
      const url = item.content?.trim() || '';
      return url.includes('/images/file/') && !blobMap[item.id];
    });

    itemsNeedingBlob.forEach(async (item) => {
      try {
        const filename = item.content.split('/images/file/').pop()?.split('?')[0];
        if (!filename) return;
        const blob = await apiClient.fetchGeneratedImageBlob(filename);
        const objUrl = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(objUrl);
          return;
        }
        objectUrlsRef.current.push(objUrl);
        setBlobMap((prev) => ({ ...prev, [item.id]: objUrl }));
      } catch {
        // Silently keep clean icon fallback rather than rendering broken images
      }
    });

    return () => {
      active = false;
    };
  }, [filteredProjects, blobMap]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      objectUrlsRef.current = [];
    };
  }, []);

  return (
    <section className="glass-panel" aria-label="Existing Project Gallery">
      <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
        <div>
          <div className="panel-title">
            <FolderOpen size={18} color="#6E56CF" />
            Project Gallery
          </div>
          <div className="panel-subtitle" style={{ marginTop: '2px' }}>
            Real saved visuals from your authenticated My Library workspace ({realDesignItems.length} total).
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="tabs-nav-bar" style={{ marginBottom: 0, padding: '4px' }}>
            <button
              type="button"
              className={`tab-item-btn ${galleryTab === 'recent' ? 'active' : ''}`}
              onClick={() => setGalleryTab('recent')}
            >
              <Clock size={13} /> Recent Designs
            </button>
            <button
              type="button"
              className={`tab-item-btn ${galleryTab === 'my-designs' ? 'active' : ''}`}
              onClick={() => setGalleryTab('my-designs')}
            >
              My Designs ({realDesignItems.length})
            </button>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => refreshLibrary()}
            disabled={isLibraryLoading}
          >
            <RefreshCw size={13} className={isLibraryLoading ? 'spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="filter-pills-row" style={{ marginBottom: '16px' }}>
        {DESIGN_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-pill ${galleryCategory === cat.id ? 'active' : ''}`}
            onClick={() => setGalleryCategory(cat.id)}
          >
            {cat.shortLabel}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {isLibraryLoading && (
        <div className="design-empty-box">
          <RefreshCw size={22} color="#6E56CF" />
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#111625' }}>
            Loading your workspace designs...
          </div>
          <div style={{ fontSize: '12.5px', color: '#64748B' }}>
            Fetching persisted creative assets from `/api/library`.
          </div>
        </div>
      )}

      {/* Error State */}
      {!isLibraryLoading && libraryError && (
        <div className="design-empty-box" style={{ borderColor: '#FCA5A5', background: '#FEF2F2' }}>
          <AlertCircle size={22} color="#DC2626" />
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#991B1B' }}>
            Unable to load workspace gallery
          </div>
          <div style={{ fontSize: '12.5px', color: '#B91C1C', maxWidth: '460px' }}>
            {libraryError}
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => refreshLibrary()}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLibraryLoading && !libraryError && filteredProjects.length === 0 && (
        <div className="design-empty-box">
          <Sparkles size={24} color="#6E56CF" />
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
            {realDesignItems.length === 0
              ? 'No saved design projects yet'
              : 'No saved designs match this category filter'}
          </div>
          <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '480px', lineHeight: 1.5 }}>
            {realDesignItems.length === 0
              ? 'Select any template above or configure custom dimensions to start a new design. Full persistent design-project saving & reopening will connect in the backend integration stage.'
              : 'Try switching back to "All Designs" or create a new template-based design above.'}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
            {galleryCategory !== 'all' && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setGalleryCategory('all')}
              >
                Show All Saved Items
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={onStartFromScratch}>
              Configure Custom Size
            </button>
          </div>
        </div>
      )}

      {/* Real Persisted Items Grid */}
      {!isLibraryLoading && !libraryError && filteredProjects.length > 0 && (
        <div className="design-projects-grid">
          {filteredProjects.map((item) => {
            const resolvedImg = blobMap[item.id] || (
              item.content?.startsWith('http://') || item.content?.startsWith('https://')
                ? item.content
                : null
            );

            let parsedDesignDoc: EditableDesignDocument | null = null;
            if (item.contentType === 'DESIGN') {
              try {
                const candidate = JSON.parse(item.content);
                if (candidate && Array.isArray(candidate.elements)) {
                  parsedDesignDoc = candidate as EditableDesignDocument;
                }
              } catch {}
            }

            return (
              <div
                key={item.id}
                className="design-project-card"
                style={{ cursor: item.contentType === 'DESIGN' ? 'pointer' : undefined }}
                onClick={() => {
                  if (item.contentType === 'DESIGN') navigate(`/user/design/editor/${item.id}`);
                }}
              >
                <div className="design-project-preview">
                  {parsedDesignDoc ? (
                    <DesignTemplateThumbnail
                      width={parsedDesignDoc.width || 1080}
                      height={parsedDesignDoc.height || 1080}
                      config={parsedDesignDoc}
                      maxWidth={210}
                      maxHeight={130}
                    />
                  ) : resolvedImg ? (
                    <img
                      src={resolvedImg}
                      alt={item.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', color: '#64748B' }}>
                      <ImageIcon size={24} color="#6E56CF" />
                      <span style={{ fontSize: '11px', fontWeight: 700 }}>{item.contentType}</span>
                    </div>
                  )}
                </div>
                <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B' }}>
                    {item.previewText || item.contentType}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span style={{ fontSize: '11px', color: '#94A3B8' }}>
                      Updated {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}
                    </span>
                    {item.contentType === 'DESIGN' && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '2px 8px', fontSize: '11px' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/user/design/editor/${item.id}`);
                        }}
                      >
                        <Edit3 size={11} /> Edit
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
