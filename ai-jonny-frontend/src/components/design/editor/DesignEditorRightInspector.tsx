import React, { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Layers,
  Sliders,
  Group,
  Ungroup,
  Upload,
  AlignCenterHorizontal,
  AlignCenterVertical
} from 'lucide-react';
import { DesignElementConfig, EditableDesignDocument } from '../../../types/designTypes';
import { BRAND_FONT_OPTIONS } from '../../../types/brandTypes';
import { apiClient } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';

interface DesignEditorRightInspectorProps {
  doc: EditableDesignDocument;
  selectedIds: string[];
  onSelectElements: (ids: string[]) => void;
  onUpdateDocument: (updater: (prev: EditableDesignDocument) => EditableDesignDocument, recordHistory?: boolean) => void;
}

export const DesignEditorRightInspector: React.FC<DesignEditorRightInspectorProps> = ({
  doc,
  selectedIds,
  onSelectElements,
  onUpdateDocument
}) => {
  const { showToast } = useApp();
  const [replacingImage, setReplacingImage] = useState(false);
  const selectedEl = selectedIds.length === 1
    ? doc.elements.find((el) => el.id === selectedIds[0]) || null
    : null;

  const updateSelected = (patch: Partial<DesignElementConfig>, recordHistory = true) => {
    if (!selectedEl) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        elements: prev.elements.map((el) => (el.id === selectedEl.id ? { ...el, ...patch } : el))
      }),
      recordHistory
    );
  };

  const handleDuplicateSelected = () => {
    if (selectedIds.length === 0) return;
    const copies: DesignElementConfig[] = [];
    doc.elements.forEach((el) => {
      if (selectedIds.includes(el.id)) {
        copies.push({
          ...el,
          id: `el_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: `${el.name} Copy`,
          xPercent: Math.min(92, el.xPercent + 4),
          yPercent: Math.min(92, el.yPercent + 4),
          groupId: undefined
        });
      }
    });
    onUpdateDocument(
      (prev) => ({ ...prev, elements: [...prev.elements, ...copies] }),
      true
    );
    onSelectElements(copies.map((c) => c.id));
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        elements: prev.elements.filter((el) => !selectedIds.includes(el.id))
      }),
      true
    );
    onSelectElements([]);
  };

  const handleGroupToggle = () => {
    if (selectedIds.length < 2) return;
    const allGroupedSame = selectedIds.every((id) => {
      const el = doc.elements.find((e) => e.id === id);
      const first = doc.elements.find((e) => e.id === selectedIds[0]);
      return Boolean(el?.groupId) && el?.groupId === first?.groupId;
    });
    const newGroupId = allGroupedSame ? undefined : `grp_${Date.now().toString(36)}`;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        elements: prev.elements.map((el) =>
          selectedIds.includes(el.id) ? { ...el, groupId: newGroupId } : el
        )
      }),
      true
    );
  };

  const moveLayerOrder = (elId: string, dir: 'up' | 'down' | 'front' | 'back') => {
    const idx = doc.elements.findIndex((el) => el.id === elId);
    if (idx === -1) return;
    const next = [...doc.elements];
    const [moved] = next.splice(idx, 1);
    if (dir === 'front') {
      next.push(moved);
    } else if (dir === 'back') {
      next.unshift(moved);
    } else {
      const target = dir === 'up' ? Math.min(next.length, idx + 1) : Math.max(0, idx - 1);
      next.splice(target, 0, moved);
    }
    onUpdateDocument((prev) => ({ ...prev, elements: next }), true);
  };

  const handleReplaceSelectedImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedEl) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      showToast('Upload PNG, JPEG, WEBP, or GIF images only.', 'warning');
      e.target.value = '';
      return;
    }
    setReplacingImage(true);
    try {
      const res = await apiClient.uploadDesignAsset(file);
      updateSelected({ type: 'image', imageUrl: res.asset.assetUrl });
      showToast('Replaced image layer with uploaded file.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setReplacingImage(false);
      e.target.value = '';
    }
  };

  const reversedLayers = [...doc.elements].reverse();

  return (
    <aside className="design-editor-sidebar design-editor-right-panel" aria-label="Properties and Layers">
      <div className="design-editor-rail-body" style={{ gap: '16px' }}>
        {/* Properties Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#111625', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Sliders size={14} color="#6E56CF" /> Element Properties
            </span>

            {selectedIds.length > 0 && (
              <div style={{ display: 'flex', gap: '4px' }}>
                {selectedIds.length >= 2 && (
                  <button type="button" className="btn btn-outline btn-sm" style={{ padding: '3px 7px' }} onClick={handleGroupToggle} title="Group / Ungroup selection">
                    <Group size={12} />
                  </button>
                )}
                <button type="button" className="btn btn-outline btn-sm" style={{ padding: '3px 7px' }} onClick={handleDuplicateSelected} title="Duplicate">
                  <Copy size={12} />
                </button>
                <button type="button" className="btn btn-outline btn-sm" style={{ padding: '3px 7px', color: '#DC2626', borderColor: '#FCA5A5' }} onClick={handleDeleteSelected} title="Delete">
                  <Trash2 size={12} />
                </button>
              </div>
            )}
          </div>

          {!selectedEl ? (
            <div style={{ fontSize: '12px', color: '#64748B', padding: '10px', borderRadius: '10px', background: '#FAFBFD', border: '1px solid #E8ECF5' }}>
              {selectedIds.length > 1
                ? `${selectedIds.length} elements selected. Drag together, Duplicate, Group, or Delete.`
                : 'Select any element on the canvas or in Layers below to customize position, typography, border, shadow, or cropping.'}
              {selectedIds.length > 1 && (
                <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: '8px', width: '100%' }} onClick={handleGroupToggle}>
                  <Ungroup size={12} /> Toggle Group Selection
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>X (%)</label>
                  <input type="number" step="0.5" className="input-field" value={selectedEl.xPercent} onChange={(e) => updateSelected({ xPercent: Number(e.target.value) })} />
                </div>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Y (%)</label>
                  <input type="number" step="0.5" className="input-field" value={selectedEl.yPercent} onChange={(e) => updateSelected({ yPercent: Number(e.target.value) })} />
                </div>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Width (%)</label>
                  <input type="number" min={1} step="0.5" className="input-field" value={selectedEl.widthPercent} onChange={(e) => updateSelected({ widthPercent: Math.max(1, Number(e.target.value)) })} />
                </div>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Height (%)</label>
                  <input type="number" min={1} step="0.5" className="input-field" value={selectedEl.heightPercent} onChange={(e) => updateSelected({ heightPercent: Math.max(1, Number(e.target.value)) })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Rotate ({selectedEl.rotation || 0}°)</label>
                  <input type="range" min={-180} max={180} value={selectedEl.rotation || 0} onChange={(e) => updateSelected({ rotation: Number(e.target.value) })} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Opacity ({Math.round((selectedEl.opacity ?? 1) * 100)}%)</label>
                  <input type="range" min={0.1} max={1} step={0.05} value={selectedEl.opacity ?? 1} onChange={(e) => updateSelected({ opacity: Number(e.target.value) })} style={{ width: '100%' }} />
                </div>
              </div>

              {/* Quick Alignment & Layer Z-Order */}
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ flex: 1, fontSize: '10.5px', padding: '4px 6px' }}
                  onClick={() => updateSelected({ xPercent: Math.round((50 - selectedEl.widthPercent / 2) * 10) / 10 })}
                  title="Center Horizontally"
                >
                  <AlignCenterHorizontal size={12} /> Center X
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ flex: 1, fontSize: '10.5px', padding: '4px 6px' }}
                  onClick={() => updateSelected({ yPercent: Math.round((50 - selectedEl.heightPercent / 2) * 10) / 10 })}
                  title="Center Vertically"
                >
                  <AlignCenterVertical size={12} /> Center Y
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ padding: '4px 6px' }}
                  onClick={() => moveLayerOrder(selectedEl.id, 'front')}
                  title="Bring to Front"
                >
                  <ChevronsUp size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ padding: '4px 6px' }}
                  onClick={() => moveLayerOrder(selectedEl.id, 'back')}
                  title="Send to Back"
                >
                  <ChevronsDown size={12} />
                </button>
              </div>

              {/* Colors & Border / Shadow */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', fontWeight: 700 }}>
                  <span>{selectedEl.type === 'text' ? 'Text BG' : 'Fill'}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <input type="color" value={selectedEl.fill?.startsWith('#') ? selectedEl.fill : '#6E56CF'} onChange={(e) => updateSelected({ fill: e.target.value.toUpperCase() })} />
                    {selectedEl.type === 'text' && selectedEl.fill && selectedEl.fill !== 'transparent' && (
                      <button
                        type="button"
                        onClick={() => updateSelected({ fill: 'transparent' })}
                        style={{ border: 'none', background: 'transparent', fontSize: '10px', color: '#DC2626', cursor: 'pointer', padding: 0 }}
                        title="Clear text highlight fill"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                {(selectedEl.type === 'text' || selectedEl.type === 'badge' || selectedEl.type === 'brand-logo') && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', fontWeight: 700 }}>
                    <span>Text Color</span>
                    <input type="color" value={selectedEl.color?.startsWith('#') ? selectedEl.color : '#111625'} onChange={(e) => updateSelected({ color: e.target.value.toUpperCase() })} />
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Radius ({selectedEl.borderRadius || 0}px)</label>
                  <input type="range" min={0} max={80} value={selectedEl.borderRadius || 0} onChange={(e) => updateSelected({ borderRadius: Number(e.target.value) })} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Shadow ({selectedEl.shadowBlur || 0}px)</label>
                  <input type="range" min={0} max={40} value={selectedEl.shadowBlur || 0} onChange={(e) => updateSelected({ shadowBlur: Number(e.target.value) })} style={{ width: '100%' }} />
                </div>
              </div>

              {/* Text Properties */}
              {(selectedEl.type === 'text' || selectedEl.type === 'badge' || selectedEl.type === 'brand-logo') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid #E8ECF5', paddingTop: '8px' }}>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Text Content</label>
                  <textarea
                    className="input-field"
                    rows={2}
                    value={selectedEl.text || ''}
                    onChange={(e) => updateSelected({ text: e.target.value })}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '6px' }}>
                    <select
                      className="input-field"
                      value={selectedEl.fontFamily || doc.fontHeading}
                      onChange={(e) => updateSelected({ fontFamily: e.target.value })}
                    >
                      {BRAND_FONT_OPTIONS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={8}
                      max={160}
                      className="input-field"
                      value={selectedEl.fontSize || 24}
                      onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                      title="Font size"
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <select
                      className="input-field"
                      value={String(selectedEl.fontWeight || 700)}
                      onChange={(e) => updateSelected({ fontWeight: Number(e.target.value) })}
                    >
                      <option value="400">Regular (400)</option>
                      <option value="600">SemiBold (600)</option>
                      <option value="700">Bold (700)</option>
                      <option value="800">ExtraBold (800)</option>
                      <option value="900">Black (900)</option>
                    </select>
                    <select
                      className="input-field"
                      value={selectedEl.textAlign || 'left'}
                      onChange={(e) => updateSelected({ textAlign: e.target.value as 'left' | 'center' | 'right' })}
                    >
                      <option value="left">Align Left</option>
                      <option value="center">Align Center</option>
                      <option value="right">Align Right</option>
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${selectedEl.fontStyle === 'italic' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => updateSelected({ fontStyle: selectedEl.fontStyle === 'italic' ? 'normal' : 'italic' })}
                    >
                      Italic Style
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${selectedEl.textTransform === 'uppercase' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => updateSelected({ textTransform: selectedEl.textTransform === 'uppercase' ? 'none' : 'uppercase' })}
                    >
                      UPPERCASE
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Line Height ({selectedEl.lineHeight || 1.2})</label>
                      <input type="range" min={0.8} max={2.5} step={0.05} value={selectedEl.lineHeight || 1.2} onChange={(e) => updateSelected({ lineHeight: Number(e.target.value) })} style={{ width: '100%' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Spacing ({selectedEl.letterSpacing || 0}px)</label>
                      <input type="range" min={-3} max={16} step={0.5} value={selectedEl.letterSpacing || 0} onChange={(e) => updateSelected({ letterSpacing: Number(e.target.value) })} style={{ width: '100%' }} />
                    </div>
                  </div>
                </div>
              )}

              {/* Image Cropping, Replacement & Fit */}
              {(selectedEl.type === 'image' || selectedEl.type === 'image-placeholder') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid #E8ECF5', paddingTop: '8px' }}>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748B' }}>Image Fit, Replace &amp; Crop</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <label className="btn btn-secondary btn-sm" style={{ flex: 1, cursor: replacingImage ? 'wait' : 'pointer', justifyContent: 'center' }}>
                      <Upload size={12} />
                      <span>{replacingImage ? 'Uploading...' : 'Replace Image'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        style={{ display: 'none' }}
                        disabled={replacingImage}
                        onChange={handleReplaceSelectedImage}
                      />
                    </label>
                    {selectedEl.imageUrl && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => updateSelected({ type: 'image-placeholder', imageUrl: '' })}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <select
                    className="input-field"
                    value={selectedEl.objectFit || 'cover'}
                    onChange={(e) => updateSelected({ objectFit: e.target.value as 'cover' | 'contain' })}
                  >
                    <option value="cover">Fill Frame (Cover Crop)</option>
                    <option value="contain">Fit Whole Image (Contain)</option>
                  </select>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ fontSize: '10.5px', color: '#64748B' }}>Crop X ({selectedEl.cropX ?? 50}%)</label>
                      <input type="range" min={0} max={100} value={selectedEl.cropX ?? 50} onChange={(e) => updateSelected({ cropX: Number(e.target.value) })} style={{ width: '100%' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '10.5px', color: '#64748B' }}>Crop Y ({selectedEl.cropY ?? 50}%)</label>
                      <input type="range" min={0} max={100} value={selectedEl.cropY ?? 50} onChange={(e) => updateSelected({ cropY: Number(e.target.value) })} style={{ width: '100%' }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Layers Ordering Stack */}
        <div style={{ borderTop: '1px solid #E8ECF5', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Layers size={14} color="#6E56CF" /> Layers ({doc.elements.length})
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {reversedLayers.map((el) => {
              const isSelected = selectedIds.includes(el.id);
              return (
                <div
                  key={el.id}
                  className={`design-layer-item ${isSelected ? 'selected' : ''}`}
                  onClick={(e) =>
                    onSelectElements(
                      e.shiftKey
                        ? isSelected
                          ? selectedIds.filter((id) => id !== el.id)
                          : [...selectedIds, el.id]
                        : [el.id]
                    )
                  }
                >
                  <span style={{ fontWeight: 600, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    {el.name}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveLayerOrder(el.id, 'up')}
                      title="Bring forward"
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748B', padding: '2px' }}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayerOrder(el.id, 'down')}
                      title="Send backward"
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748B', padding: '2px' }}
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            elements: prev.elements.map((it) => (it.id === el.id ? { ...it, visible: it.visible === false } : it))
                          }),
                          true
                        )
                      }
                      title="Toggle visibility"
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: el.visible === false ? '#EF4444' : '#64748B', padding: '2px' }}
                    >
                      {el.visible === false ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            elements: prev.elements.map((it) => (it.id === el.id ? { ...it, locked: !it.locked } : it))
                          }),
                          true
                        )
                      }
                      title="Toggle lock"
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: el.locked ? '#6E56CF' : '#64748B', padding: '2px' }}
                    >
                      {el.locked ? <Lock size={12} /> : <Unlock size={12} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
