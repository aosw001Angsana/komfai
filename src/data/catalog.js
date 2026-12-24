import RAW_PRODUCTS from './luxeProducts.json';

// Complete Luxe Delier product catalog — all 541 products across all 8 categories on https://luxedelier.com/
export const LUXE_CATEGORIES = [
  { id: 'sling',           label: 'Sling (โถงบันได)', labelEn: 'Sling',           mount: 'ceiling', url: 'https://luxedelier.com/sling/' },
  { id: 'modern_luxury',   label: 'Modern Luxury',    labelEn: 'Modern Luxury',   mount: 'ceiling', url: 'https://luxedelier.com/modern-luxury/' },
  { id: 'classic',         label: 'Classic',          labelEn: 'Classic',         mount: 'ceiling', url: 'https://luxedelier.com/classic/' },
  { id: 'modern',          label: 'Modern',           labelEn: 'Modern',          mount: 'ceiling', url: 'https://luxedelier.com/modern/' },
  { id: 'ceiling_crystal', label: 'Ceiling Crystal',  labelEn: 'Ceiling Crystal', mount: 'ceiling', url: 'https://luxedelier.com/celing-crystal/' },
  { id: 'ceiling',         label: 'Ceiling',          labelEn: 'Ceiling',         mount: 'ceiling', url: 'https://luxedelier.com/celing/' },
  { id: 'wall',            label: 'Wall (กิ่งผนัง)',   labelEn: 'Wall',            mount: 'wall',    url: 'https://luxedelier.com/wall/' },
  { id: 'floortable',      label: 'Floor + Table',    labelEn: 'Floor + Table',   mount: 'floor',   url: 'https://luxedelier.com/floortable/' },
];

export const CATEGORY_MAP = Object.fromEntries(LUXE_CATEGORIES.map((c) => [c.id, c]));

const UPLOADS_BASE = 'https://luxedelier.com/wp-content/uploads/';

export function createDefaultProducts() {
  const list = [];
  for (const cat of LUXE_CATEGORIES) {
    const entries = RAW_PRODUCTS[cat.id] || [];
    entries.forEach(([slug, name, thumbRel], idx) => {
      list.push({
        id: `${cat.id}_${slug}`,
        category: cat.id,
        name,
        mount: cat.mount,
        url: `https://luxedelier.com/product/${slug}/`,
        thumb: thumbRel ? (thumbRel.startsWith('http') ? thumbRel : `${UPLOADS_BASE}${thumbRel}`) : '',
        variant: idx % 3,
        order: idx,
        modelMeta: null,
      });
    });
  }
  return list;
}
