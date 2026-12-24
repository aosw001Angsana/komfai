// Real Luxe Delier product catalog (8 categories × 10 real SKUs from https://luxedelier.com/)
// Each item supports per-product 3D file upload (.glb/.gltf/.obj/.fbx/.stl) via Admin Back-Office (IndexedDB).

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

const RAW_CATALOG = {
  sling: [
    ['Sling C-02',      'https://luxedelier.com/product/sling-c-02/',      'https://luxedelier.com/wp-content/uploads/2020/08/53.Sling-C-02-B-247x247.jpg'],
    ['Sling C-01',      'https://luxedelier.com/product/sling-c-01/',      'https://luxedelier.com/wp-content/uploads/2020/08/56.Sling-C-01-80-247x247.jpg'],
    ['Sling C-03',      'https://luxedelier.com/product/sling-c-03/',      'https://luxedelier.com/wp-content/uploads/2020/08/54.Sling-C-03-247x247.jpg'],
    ['Sling C-54',      'https://luxedelier.com/product/sling-c-54/',      'https://luxedelier.com/wp-content/uploads/2020/08/80-4-247x247.jpg'],
    ['Sling C-6002-5',  'https://luxedelier.com/product/sling-c-6002-5/',  'https://luxedelier.com/wp-content/uploads/2020/09/crys1-1-247x247.png'],
    ['Sling C-6029',    'https://luxedelier.com/product/sling-c-6029/',    'https://luxedelier.com/wp-content/uploads/2020/09/11.Sling-C-6029-247x247.jpg'],
    ['Sling C-6037',    'https://luxedelier.com/product/sling-c-6037-5/',  'https://luxedelier.com/wp-content/uploads/2020/09/crys4-1-247x247.png'],
    ['Sling C-6041-7',  'https://luxedelier.com/product/sling-c-6041-7/',  'https://luxedelier.com/wp-content/uploads/2020/09/16.Sling-C-6041-7-247x247.jpg'],
    ['Sling C-6067',    'https://luxedelier.com/product/sling-c-6067/',    'https://luxedelier.com/wp-content/uploads/2020/09/24.Sling-C-6067-7-247x247.jpg'],
    ['Sling C-7004',    'https://luxedelier.com/product/sling-c-7004/',    'https://luxedelier.com/wp-content/uploads/2020/09/37.Sling-C-7004-247x247.jpg'],
  ],
  modern_luxury: [
    ['Pendant C-6128G', 'https://luxedelier.com/product/pendant-c-6128g/',   'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-6128G-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6128B', 'https://luxedelier.com/product/pendant-c-6128b/',   'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-6128B-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6128W', 'https://luxedelier.com/product/pendant-c-6128w/',   'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-6128W-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6074B', 'https://luxedelier.com/product/pendant-c-6074b-2/', 'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-6074B-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6074A', 'https://luxedelier.com/product/pendant-c-6074a-2/', 'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-6074A-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-5183B', 'https://luxedelier.com/product/pendant-c-5183b/',   'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-5183B-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-5183A', 'https://luxedelier.com/product/pendant-c-5183a/',   'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-5183A-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6152B', 'https://luxedelier.com/product/pendant-c-6152b/',   'https://luxedelier.com/wp-content/uploads/2023/09/2Pendant-C-6152B-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6152A', 'https://luxedelier.com/product/pendant-c-6152a/',   'https://luxedelier.com/wp-content/uploads/2023/09/2Pendant-C-6152A-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-6135B', 'https://luxedelier.com/product/pendant-c-6135b/',   'https://luxedelier.com/wp-content/uploads/2023/09/Pendant-C-6135B-%E0%B8%9B%E0%B8%81-247x247.jpg'],
  ],
  classic: [
    ['Pendant C-91405', 'https://luxedelier.com/product/pendant-c-91405/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91405-%E0%B8%9B%E0%B8%812-247x247.jpg'],
    ['Pendant C-91479', 'https://luxedelier.com/product/pendant-c-91479/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91479-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91480', 'https://luxedelier.com/product/pendant-c-91480/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91480-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91425', 'https://luxedelier.com/product/pendant-c-91425/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91425-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91415', 'https://luxedelier.com/product/pendant-c-91415/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91415-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91402', 'https://luxedelier.com/product/pendant-c-91402/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91402-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91379', 'https://luxedelier.com/product/pendant-c-91379/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91379-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91418', 'https://luxedelier.com/product/pendant-c-91418/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91418-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91380', 'https://luxedelier.com/product/pendant-c-91380/', 'https://luxedelier.com/wp-content/uploads/2022/12/Pendant-C-91380-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant C-91453', 'https://luxedelier.com/product/pendant-c-91453/', 'https://luxedelier.com/wp-content/uploads/2021/09/21.Pendant-C-91453-Cover-247x247.jpg'],
  ],
  modern: [
    ['Pendant N-1001R', 'https://luxedelier.com/product/pendant-n-1001r/', 'https://luxedelier.com/wp-content/uploads/2021/07/Pendant-N-1001R-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1001S', 'https://luxedelier.com/product/pendant-n-1001s/', 'https://luxedelier.com/wp-content/uploads/2023/11/Pendant-N-1001S-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1002R', 'https://luxedelier.com/product/pendant-n-1002r/', 'https://luxedelier.com/wp-content/uploads/2021/07/N-1002R-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1002S', 'https://luxedelier.com/product/pendant-n-1002s/', 'https://luxedelier.com/wp-content/uploads/2021/07/1002S-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1003S', 'https://luxedelier.com/product/pendant-n-1003s/', 'https://luxedelier.com/wp-content/uploads/2023/11/Pendant-N-1003S-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1004S', 'https://luxedelier.com/product/pendant-n-1004s/', 'https://luxedelier.com/wp-content/uploads/2023/11/Pendant-N-1004S-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1005S', 'https://luxedelier.com/product/pendant-n-1005s/', 'https://luxedelier.com/wp-content/uploads/2023/11/Pendant-N-1005S-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1016S', 'https://luxedelier.com/product/pendant-n-1016s/', 'https://luxedelier.com/wp-content/uploads/2023/11/11437337934_576085233-247x247.jpg'],
    ['Pendant N-1023S', 'https://luxedelier.com/product/pendant-n-1023s/', 'https://luxedelier.com/wp-content/uploads/2023/11/Pendant-N-1023S-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Pendant N-1030S', 'https://luxedelier.com/product/pendant-n-1030s/', 'https://luxedelier.com/wp-content/uploads/2023/11/Pendant-N-1030S-%E0%B8%9B%E0%B8%811-247x247.jpg'],
  ],
  ceiling_crystal: [
    ['Celing C-01',   'https://luxedelier.com/product/celing-c-01/',   'https://luxedelier.com/wp-content/uploads/2021/09/1.Celing-C-01-Cover-247x247.jpg'],
    ['Celing C-02',   'https://luxedelier.com/product/celing-c-02/',   'https://luxedelier.com/wp-content/uploads/2021/09/2.Celing-C-02-Cover-247x247.jpg'],
    ['Celing C-X262', 'https://luxedelier.com/product/celing-c-x262/', 'https://luxedelier.com/wp-content/uploads/2021/09/3.Celing-C-X262-Cover-247x247.jpg'],
    ['Celing C-X797', 'https://luxedelier.com/product/celing-c-x797/', 'https://luxedelier.com/wp-content/uploads/2021/09/4.Celing-C-X797-100-Cover-247x247.jpg'],
    ['Celing C-X121', 'https://luxedelier.com/product/celing-c-x121/', 'https://luxedelier.com/wp-content/uploads/2021/09/5.Celing-C-X121-100-Cover-247x247.jpg'],
    ['Celing C-X127', 'https://luxedelier.com/product/celing-c-x127/', 'https://luxedelier.com/wp-content/uploads/2021/09/6.Celing-C-X127-Cover-247x247.jpg'],
    ['Celing C-X132', 'https://luxedelier.com/product/celing-c-x132/', 'https://luxedelier.com/wp-content/uploads/2021/09/7.Celing-C-X132-Cover-247x247.jpg'],
    ['Celing C-X159', 'https://luxedelier.com/product/celing-c-x159/', 'https://luxedelier.com/wp-content/uploads/2021/09/8.Celing-C-X159-Cover-247x247.jpg'],
    ['Celing C-X11',  'https://luxedelier.com/product/celing-c-x11/',  'https://luxedelier.com/wp-content/uploads/2021/09/9.Celing-C-X11-Cover-247x247.jpg'],
    ['Celing C-X232', 'https://luxedelier.com/product/celing-c-x232/', 'https://luxedelier.com/wp-content/uploads/2021/09/10.Celing-C-X232-Cover-247x247.jpg'],
  ],
  ceiling: [
    ['Celing N-810-1',  'https://luxedelier.com/product/celing-n-810-1/',  'https://luxedelier.com/wp-content/uploads/2021/09/28.Celing-C-X161-3-100-Cover-247x247.png'],
    ['Celing N-810-2',  'https://luxedelier.com/product/celing-n-810-2/',  'https://luxedelier.com/wp-content/uploads/2021/09/37.Celing-N-810-2-Cover-247x247.png'],
    ['Celing N-066G',   'https://luxedelier.com/product/celing-066g/',     'https://luxedelier.com/wp-content/uploads/2021/09/28.Celing-C-X161-3-Cover-247x247.png'],
    ['Celing N-066B',   'https://luxedelier.com/product/celing-n-066b/',   'https://luxedelier.com/wp-content/uploads/2021/09/38.Celing-N-066B-Cover-247x247.png'],
    ['Celing N-19199G', 'https://luxedelier.com/product/celing-n-19199g/', 'https://luxedelier.com/wp-content/uploads/2021/09/39.Celing-N-19199B-Cover-247x247.png'],
    ['Celing N-19199B', 'https://luxedelier.com/product/celing-n-19199b/', 'https://luxedelier.com/wp-content/uploads/2021/09/39.Celing-N-19199B-Cover-1-247x247.png'],
    ['Celing N-889',    'https://luxedelier.com/product/celing-n-889/',    'https://luxedelier.com/wp-content/uploads/2021/09/40.Celing-N-889-Cover-247x247.png'],
    ['Celing N-2038G',  'https://luxedelier.com/product/celing-n-2038g/',  'https://luxedelier.com/wp-content/uploads/2021/09/41.Celing-N-2038G-Cover-247x247.png'],
    ['Celing N-2038B',  'https://luxedelier.com/product/celing-n-2038b/',  'https://luxedelier.com/wp-content/uploads/2021/09/41.Celing-N-2038B-Cover-247x247.png'],
    ['Celing N-6873W',  'https://luxedelier.com/product/celing-n-6873w/',  'https://luxedelier.com/wp-content/uploads/2021/09/43.Celing-N-6873W-Cover-247x247.png'],
  ],
  wall: [
    ['Wall N-716',    'https://luxedelier.com/product/wall-n-716/',    'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-716-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall N-715',    'https://luxedelier.com/product/wall-n-715/',    'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-715-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall N-5105',   'https://luxedelier.com/product/wall-n-5105/',   'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-5105-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall C-7627',   'https://luxedelier.com/product/wall-c-7627/',   'https://luxedelier.com/wp-content/uploads/2024/06/Wall-C-7627-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall C-7626-2', 'https://luxedelier.com/product/wall-c-7626-2/', 'https://luxedelier.com/wp-content/uploads/2024/06/Wall-C-7626-2-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall C-7626-1', 'https://luxedelier.com/product/wall-c-7626-1/', 'https://luxedelier.com/wp-content/uploads/2024/06/Wall-C-7626-1-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall N-7624A',  'https://luxedelier.com/product/wall-n-7624-2/', 'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-7624-%E0%B8%9B%E0%B8%81-1-247x247.jpg'],
    ['Wall N-7624',   'https://luxedelier.com/product/wall-n-7624/',   'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-7624-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall N-7622',   'https://luxedelier.com/product/wall-n-7622/',   'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-7622-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Wall N-7621',   'https://luxedelier.com/product/wall-n-7621/',   'https://luxedelier.com/wp-content/uploads/2024/06/Wall-N-7621-%E0%B8%9B%E0%B8%81-247x247.jpg'],
  ],
  floortable: [
    ['Floor-FCF001', 'https://luxedelier.com/product/floor-fcf001/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF001-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF006', 'https://luxedelier.com/product/floor-fcf006/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF006-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF025', 'https://luxedelier.com/product/floor-fcf025/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF025-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF210', 'https://luxedelier.com/product/floor-fcf210/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF210-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF211', 'https://luxedelier.com/product/floor-fcf211/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF211-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF229', 'https://luxedelier.com/product/floor-fcf229/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF229-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF238', 'https://luxedelier.com/product/floor-fcf238/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF238-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF245', 'https://luxedelier.com/product/floor-fcf245/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF245-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF257', 'https://luxedelier.com/product/floor-fcf257/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF257-%E0%B8%9B%E0%B8%81-247x247.jpg'],
    ['Floor-FCF283', 'https://luxedelier.com/product/floor-fcf283/', 'https://luxedelier.com/wp-content/uploads/2024/06/Floor-FCF283-%E0%B8%9B%E0%B8%81-247x247.jpg'],
  ],
};

export function createDefaultProducts() {
  const list = [];
  for (const cat of LUXE_CATEGORIES) {
    const entries = RAW_CATALOG[cat.id] || [];
    entries.forEach(([name, url, thumb], idx) => {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      list.push({
        id: `${cat.id}_${slug}`,
        category: cat.id,
        name,
        mount: cat.mount,
        url,
        thumb,
        variant: idx % 3,
        order: idx,
        modelMeta: null, // { fileName, size, uploadedAt } when custom 3D uploaded
      });
    });
  }
  return list;
}
