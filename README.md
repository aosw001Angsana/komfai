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
  - Local drafts stay in IndexedDB. Administrators can publish selected products and models to GitHub Pages for all visitors.
- **2 Fully Furnished Luxury Mansion Rooms + Lush European Villa Garden Views**:
  - **Room 1 (`โถงบันไดดับเบิ้ลสเปซ`)**: Sweeping curved wrought-iron grand staircase, mezzanine balcony, recessed circular dome & golden cove LEDs, bronze alcove altar console, potted parlor palm, classical mural, openwork gilded arch screen, and sunlit arched garden window
  - **Room 2 (`ห้องรับแขกโถงสูง`)**: 2-tier golden stepped coffered ceiling, curved olive-green velvet center sofa with plush cushions, sculpted French silver-grey velvet armchairs, mirrored floral coffee table, 4 gold bar stools along a dark fluted bar counter, Corinthian columns & twin backlit arched niches, and tall curtained windows opening onto a sunlit European garden with cypress/olive trees & rolling hills
- **Smooth Real-Time WebGPU Engine**:
  - Hardware-MSAA WebGPU renderer, 24-hour GPU TSL sky & lighting, Thai/English `WASD` + arrow walking controls, drag-to-move fixture placement, and optional WebGPU SSGI.

## เผยแพร่ข้อมูลจากเครื่องที่อัปโหลด

1. เปิด [หลังบ้าน](https://aosw001angsana.github.io/komfai/#admin) ในเบราว์เซอร์และโปรไฟล์เดิม หากเคยสำรองข้อมูลไว้ สามารถกด **นำเข้าข้อมูล** เพื่อคืนสินค้าและไฟล์ 3D ในเครื่องได้
2. กด **เผยแพร่ให้ทุกคน** ตรวจสินค้าและไฟล์ที่ต้องการแชร์ รายการลบจะต้องเลือกเอง
3. ใช้ลิงก์ในหน้าต่างเผยแพร่เพื่อสร้าง GitHub fine-grained token อายุสั้น เลือก **Only select repositories → komfai** และ **Contents → Read and write** ใช้เฉพาะกับเว็บของคุณบน `aosw001angsana.github.io/komfai/` เท่านั้น ห้ามส่งโทเคนในแชตหรือบันทึกลงในโค้ด
4. วางโทเคนในช่องยืนยันแล้วกด **ยืนยันเผยแพร่** รอให้ [GitHub Pages](https://github.com/aosw001Angsana/komfai/actions) ทำงานเสร็จ แล้วเปิดหน้าร้านอีกครั้ง สามารถส่ง **ลิงก์สินค้า** ให้ลูกค้าเปิดดูรุ่นที่เลือกได้เลย

ลูกค้าไม่ต้องเข้าสู่ระบบ ไฟล์ที่เผยแพร่ดาวน์โหลดได้และยังอยู่ในประวัติ Git แม้จะลบออกจากหน้าร้านแล้ว ควรใช้โมเดลที่รวมทรัพยากรทั้งหมดในไฟล์เดียว เช่น GLB แต่ละไฟล์ต้องไม่เกิน 100 MB

## Publishing and verification

The storefront merges `catalog.json` over the built-in products on page load and fetches a model when selected. Local drafts take priority in their original browser. GitHub authorizes writes. The app sends the token only to the repository API for the current submission and never writes it to storage.

The publisher updates `public/` and `docs/` in one fast-forward commit on `main`. Pull the latest branch before rebuilding so Vite includes the published catalog and files. A conflicting revision requires reloading the storefront and reviewing pending changes again.

Run `node --test tests/publication.test.js` for the publication checks and `npm run build` to regenerate the Pages site.
