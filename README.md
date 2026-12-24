# Luxe Delier 3D Lighting Showroom & Admin CMS (`komfai`)

Interactive real-time **WebGPU** 3D lighting & chandelier showroom with a built-in **Storefront + Admin Back-Office CMS**, built with Three.js r188 (`three/webgpu` + TSL) and Vite for [Luxe Delier](https://luxedelier.com/).

**Live Demo (หน้าบ้าน):** https://aosw001angsana.github.io/komfai/  
**Admin Back-Office (ระบบหลังบ้าน):** https://aosw001angsana.github.io/komfai/#admin

## Key Features
- **Product-by-Product Real Luxe Delier Catalog (All 541 SKUs across 8 Categories)**:
  - `Sling`, `Modern Luxury`, `Classic`, `Modern`, `Ceiling Crystal`, `Ceiling`, `Wall`, `Floor + Table`
  - Individual product cards with real thumbnails, SKU search, filter by uploaded 3D status, and direct links to `luxedelier.com`
- **Admin Back-Office (`ระบบหลังบ้าน`) + Persistent `IndexedDB` Storage**:
  - Upload custom `.glb`, `.gltf`, `.obj`, `.fbx`, or `.stl` 3D files per individual product SKU
  - Add new products (with thumbnail & 3D file), preview directly in the 3D showroom, remove/replace 3D models, and Export/Import full JSON catalog backups
  - Automatically syncs Admin uploads to the Storefront persistently across browser refreshes via `IndexedDB` (and supports optional static `public/catalog.json` publishing)
- **2 Fully Furnished Luxury Mansion Rooms + Lush European Villa Garden Views**:
  - **Room 1 (`โถงบันไดดับเบิ้ลสเปซ`)**: Sweeping curved wrought-iron grand staircase, mezzanine balcony, recessed circular dome & golden cove LEDs, bronze alcove altar console, potted parlor palm, classical mural, openwork gilded arch screen, and sunlit arched garden window
  - **Room 2 (`ห้องรับแขกโถงสูง`)**: 2-tier golden stepped coffered ceiling, curved olive-green velvet center sofa with plush cushions, sculpted French silver-grey velvet armchairs, mirrored floral coffee table, 4 gold bar stools along a dark fluted bar counter, Corinthian columns & twin backlit arched niches, and tall curtained windows opening onto a sunlit European garden with cypress/olive trees & rolling hills
- **Smooth Real-Time WebGPU Engine**:
  - Hardware-MSAA WebGPU renderer, 24-hour GPU TSL sky & lighting, Thai/English `WASD` + arrow walking controls, drag-to-move fixture placement, and optional WebGPU SSGI.
