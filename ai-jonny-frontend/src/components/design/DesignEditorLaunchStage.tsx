import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Layers, Palette, Sparkles, CheckCircle2, Info } from 'lucide-react';
import { InitializedDesignPayload } from '../../types/designTypes';
import { DesignTemplateThumbnail } from './DesignTemplateThumbnail';
import './DesignStudio.css';

export const DESIGN_HANDOFF_STORAGE_KEY = 'zunme_design_handoff_draft';

export const DesignEditorLaunchStage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<InitializedDesignPayload | null>(() => {
    const navState = location.state as InitializedDesignPayload | null;
    if (navState && navState.draftId) {
      return navState;
    }
    try {
      const saved = sessionStorage.getItem(DESIGN_HANDOFF_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as InitializedDesignPayload) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const navState = location.state as InitializedDesignPayload | null;
    if (navState && navState.draftId) {
      setDraft(navState);
      try {
        sessionStorage.setItem(DESIGN_HANDOFF_STORAGE_KEY, JSON.stringify(navState));
      } catch {
        // Ignore session storage quota errors
      }
    }
  }, [location.state]);

  if (!draft) {
    return (
      <div className="dashboard-page-container">
        <div className="design-empty-box">
          <Sparkles size={26} color="#6E56CF" />
          <div style={{ fontSize: '16px', fontWeight: 800, color: '#111625' }}>
            No initialized template selected
          </div>
          <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '460px' }}>
            Choose a preset template or configure custom dimensions from Creative Design Studio to initialize an editor session.
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => navigate('/user/design')}
          >
            <ArrowLeft size={14} /> Back to Design Studio Hub
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Palette size={26} color="#6E56CF" />
            {draft.title}
          </h1>
          <p className="dashboard-subtitle">
            Initialized configuration passed to Editor Stage ({draft.width}×{draft.height} px • {draft.templateName}).
          </p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => navigate('/user/design')}
          >
            <ArrowLeft size={15} /> Change Template
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '20px'
        }}
      >
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 800, color: '#111625' }}>
              Initialized Artboard Payload
            </span>
            <span className="status-chip positive">
              <CheckCircle2 size={12} /> Ready for MP-03 Canvas
            </span>
          </div>

          <div
            style={{
              width: '100%',
              minHeight: '260px',
              background: '#F4F6FC',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px'
            }}
          >
            <DesignTemplateThumbnail
              width={draft.width}
              height={draft.height}
              config={draft.defaultConfig}
              appliedBrand={draft.appliedBrand}
              maxWidth={380}
              maxHeight={260}
            />
          </div>

          <div style={{ fontSize: '12px', color: '#64748B', textAlign: 'center' }}>
            {draft.metadata.safeAreaNote}
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ fontSize: '15px', fontWeight: 800, color: '#111625', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Info size={16} color="#6E56CF" /> Handoff Specification (MP-02 -&gt; MP-03)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12.5px' }}>
            <div style={{ padding: '10px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
              <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 700 }}>TEMPLATE</div>
              <div style={{ color: '#111625', fontWeight: 700, marginTop: '2px' }}>{draft.templateName}</div>
            </div>
            <div style={{ padding: '10px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
              <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 700 }}>DIMENSIONS</div>
              <div style={{ color: '#111625', fontWeight: 700, marginTop: '2px' }}>{draft.width} × {draft.height} px</div>
            </div>
            <div style={{ padding: '10px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
              <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 700 }}>CATEGORY</div>
              <div style={{ color: '#111625', fontWeight: 700, marginTop: '2px' }}>{draft.category}</div>
            </div>
            <div style={{ padding: '10px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
              <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 700 }}>BRAND KIT</div>
              <div style={{ color: '#111625', fontWeight: 700, marginTop: '2px' }}>
                {draft.appliedBrand ? draft.appliedBrand.brandName : 'Default Palette'}
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#111625', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Layers size={14} color="#6E56CF" /> Elements Queued for Interactive Canvas ({draft.defaultConfig.elements.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {draft.defaultConfig.elements.map((el, idx) => (
                <div
                  key={el.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#FAFBFD',
                    border: '1px solid #E8ECF5',
                    fontSize: '12px'
                  }}
                >
                  <span style={{ fontWeight: 700, color: '#111625' }}>
                    {idx + 1}. {el.name}
                  </span>
                  <span style={{ color: '#64748B', textTransform: 'uppercase', fontSize: '10.5px', fontWeight: 700 }}>
                    {el.type}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: '#EEF2FF',
              border: '1px solid #C7D2FE',
              fontSize: '12.5px',
              color: '#312E81',
              lineHeight: 1.5
            }}
          >
            <strong>Next Stage (MP-03):</strong> The full interactive canvas editor (drag/drop positioning, resize/rotate handles, inline text editing, and layer controls) mounts onto this initialized payload.
          </div>
        </div>
      </div>
    </div>
  );
};
