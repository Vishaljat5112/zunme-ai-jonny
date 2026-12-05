import React, { useEffect, useState } from 'react';
import { X, Download, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AppliedBrandKit, EditableDesignDocument } from '../../../types/designTypes';
import {
  exportDesignAsJpg,
  exportDesignAsPdf,
  exportDesignAsPng,
  exportDesignToDataUrlPreview
} from './designExporter';
import { useApp } from '../../../context/AppContext';

interface DesignExportPreviewModalProps {
  isOpen: boolean;
  title: string;
  doc: EditableDesignDocument;
  appliedBrand: AppliedBrandKit | null;
  onClose: () => void;
}

export const DesignExportPreviewModal: React.FC<DesignExportPreviewModalProps> = ({
  isOpen,
  title,
  doc,
  appliedBrand,
  onClose
}) => {
  const { showToast } = useApp();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'png' | 'jpg' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoadingPreview(true);
    setError(null);
    exportDesignToDataUrlPreview(doc, appliedBrand)
      .then((url) => setPreviewUrl(url))
      .catch((err) => setError(err instanceof Error ? err.message : 'Preview rendering failed.'))
      .finally(() => setLoadingPreview(false));
  }, [isOpen, doc, appliedBrand]);

  if (!isOpen) return null;

  const handleDownload = async (fmt: 'png' | 'jpg' | 'pdf') => {
    setExportingFormat(fmt);
    setError(null);
    try {
      if (fmt === 'png') await exportDesignAsPng(title, doc, appliedBrand);
      else if (fmt === 'jpg') await exportDesignAsJpg(title, doc, appliedBrand);
      else await exportDesignAsPdf(title, doc, appliedBrand);
      showToast(`Exported "${title}" as ${fmt.toUpperCase()} (${doc.width}×${doc.height}).`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to export ${fmt.toUpperCase()}.`;
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="design-modal-backdrop" role="dialog" aria-modal="true" aria-label="Export Creative Design" onClick={onClose}>
      <div className="design-modal-card" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid #E8ECF5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#111625' }}>
              Preview &amp; Export — {title}
            </h2>
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              Full-resolution render at {doc.width}×{doc.height} px {doc.transparentBg ? '• Transparent PNG supported' : ''}
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            className={doc.transparentBg ? 'design-artboard-checkerboard' : ''}
            style={{
              minHeight: '280px',
              maxHeight: '400px',
              backgroundColor: doc.transparentBg ? undefined : '#F4F6FC',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              overflow: 'hidden'
            }}
          >
            {loadingPreview ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569', fontWeight: 600 }}>
                <RefreshCw size={16} className="spin" /> Rendering high-DPI export preview...
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={`Preview of ${title}`}
                style={{ maxWidth: '100%', maxHeight: '360px', objectFit: 'contain', boxShadow: '0 10px 28px rgba(15,23,42,0.16)' }}
              />
            ) : null}
          </div>

          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: '#FEF2F2', color: '#991B1B', fontSize: '12.5px', fontWeight: 600 }}>
              <AlertCircle size={15} /> {error}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={exportingFormat !== null}
              onClick={() => handleDownload('png')}
            >
              <Download size={14} />
              <span>{exportingFormat === 'png' ? 'Exporting...' : 'Download PNG'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={exportingFormat !== null}
              onClick={() => handleDownload('jpg')}
            >
              <Download size={14} />
              <span>{exportingFormat === 'jpg' ? 'Exporting...' : 'Download JPEG'}</span>
            </button>

            <button
              type="button"
              className="btn btn-outline"
              disabled={exportingFormat !== null}
              onClick={() => handleDownload('pdf')}
            >
              <Download size={14} />
              <span>{exportingFormat === 'pdf' ? 'Exporting...' : 'Download PDF'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#64748B' }}>
            <CheckCircle2 size={13} color="#059669" />
            <span>Exact pixel ratio preserved cleanly. JPEG uses solid background composite; PNG preserves transparency when enabled.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
