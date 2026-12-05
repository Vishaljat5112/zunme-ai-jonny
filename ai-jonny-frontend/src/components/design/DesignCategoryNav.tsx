import React from 'react';
import { DESIGN_CATEGORIES } from '../../data/designTemplatesData';
import { DesignCategoryId, DesignCategoryMeta } from '../../types/designTypes';

interface DesignCategoryNavProps {
  categories?: DesignCategoryMeta[];
  activeCategory: DesignCategoryId;
  onSelectCategory: (cat: DesignCategoryId) => void;
  categoryCounts: Record<DesignCategoryId, number>;
}

export const DesignCategoryNav: React.FC<DesignCategoryNavProps> = ({
  categories = DESIGN_CATEGORIES,
  activeCategory,
  onSelectCategory,
  categoryCounts
}) => {
  return (
    <div className="design-category-bar" role="tablist" aria-label="Creative Design Studio Categories">
      {categories.map((cat) => {
        const isActive = activeCategory === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`design-category-pill ${isActive ? 'active' : ''}`}
            onClick={() => onSelectCategory(cat.id)}
            title={cat.description}
          >
            <span>{cat.label}</span>
            <span className="design-category-count">{categoryCounts[cat.id] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
};
