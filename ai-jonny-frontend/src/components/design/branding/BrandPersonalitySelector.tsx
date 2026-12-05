import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BRAND_ARCHETYPES, BrandArchetypeId } from '../../../types/brandTypes';

interface BrandPersonalitySelectorProps {
  selectedArchetype: BrandArchetypeId;
  onSelect: (archetypeId: BrandArchetypeId) => void;
}

export const BrandPersonalitySelector: React.FC<BrandPersonalitySelectorProps> = ({
  selectedArchetype,
  onSelect
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ fontSize: '13px', color: '#475569' }}>
        Select one of the 12 core brand archetypes to guide messaging tone, design composition, and visual identity consistency.
      </div>

      <div className="branding-archetypes-grid" role="radiogroup" aria-label="12 Brand Archetypes">
        {BRAND_ARCHETYPES.map((arch) => {
          const isSelected = selectedArchetype === arch.id;
          return (
            <button
              key={arch.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`branding-archetype-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelect(arch.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800, color: '#111625' }}>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '999px',
                      backgroundColor: arch.accentHex
                    }}
                  />
                  {arch.name}
                </span>
                {isSelected && <CheckCircle2 size={16} color="#6E56CF" />}
              </div>

              <div style={{ fontSize: '11.5px', color: '#5F6B85', fontStyle: 'italic' }}>
                “{arch.motto}”
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                {arch.traits.map((trait) => (
                  <span
                    key={trait}
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 600,
                      padding: '2px 7px',
                      borderRadius: '6px',
                      background: isSelected ? '#FFFFFF' : '#F1F5F9',
                      color: '#334155'
                    }}
                  >
                    {trait}
                  </span>
                ))}
              </div>

              <div style={{ fontSize: '11px', color: '#64748B', marginTop: 'auto', paddingTop: '4px' }}>
                Tone: {arch.recommendedTone}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
