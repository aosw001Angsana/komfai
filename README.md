# Luxe Delier 3D Lighting Showroom & Admin CMS (`komfai`)

Interactive real-time **WebGPU** 3D lighting & chandelier showroom with a built-in **Storefront + Admin Back-Office CMS**, built with Three.js r188 (`three/webgpu` + TSL) and Vite for [Luxe Delier](https://luxedelier.com/).

**Live Demo (หน้าบ้าน):** https://aosw001angsana.github.io/komfai/  
**Admin Back-Office (ระบบหลังบ้าน):** https://aosw001angsana.github.io/komfai/#admin

## Key Features
- **Product-by-Product Real Luxe Delier Catalog (All 541 SKUs across 8 Categories)**:
  - `Sling`, `Modern Luxury`, `Classic`, `Modern`, `Ceiling Crystal`, `Ceiling`, `Wall`, `Floor + Table`
  - Individual product cards with real thumbnails, SKU search, filter by 360° preview availability, and direct links to `luxedelier.com`
- **Admin Back-Office (`ระบบหลังบ้าน`) + Persistent `IndexedDB` Storage**:
  - Upload custom `.glb`, `.gltf`, `.obj`, `.fbx`, or `.stl` 3D files per individual product SKU
  - Add new products (with thumbnail & 3D file), preview directly in the 3D showroom, remove/replace 3D models, and Export/Import full encrypted JSON catalog backups
  - The owner signs in with a local password and a GitHub fine-grained token. Each new model upload automatically publishes rendered views to GitHub Pages. Encrypted originals stay in the browser.
- **2 Fully Furnished Luxury Mansion Rooms + Lush European Villa Garden Views**:
  - **Room 1 (`โถงบันไดดับเบิ้ลสเปซ`)**: Sweeping curved wrought-iron grand staircase, mezzanine balcony, recessed circular dome & golden cove LEDs, bronze alcove altar console, potted parlor palm, classical mural, openwork gilded arch screen, and sunlit arched garden window
  - **Room 2 (`ห้องรับแขกโถงสูง`)**: 2-tier golden stepped coffered ceiling, cream velvet center sofa, a pair of pleated lamps on turned walnut tables, sculpted sage armchairs with three seating layouts, mirrored floral coffee table, 4 gold bar stools along a dark fluted bar counter, Corinthian columns & twin backlit arched niches, and tall curtained windows opening onto a sunlit European garden with cypress/olive trees & rolling hills
- **Smooth Real-Time WebGPU Engine**:
  - Hardware-MSAA WebGPU renderer, 24-hour GPU TSL sky & lighting, Thai/English `WASD` + arrow walking controls, drag-to-move fixture placement, and optional WebGPU SSGI.

## เลือกบรรยากาศห้อง

ในแท็บ **ฉากและผนัง** เลือก **งาช้าง** **สวนยามเช้า** หรือ **ยามค่ำ** ได้ ทั้งสองห้องปรับสีผนัง พื้น และแสงได้ด้วยตนเอง ห้องรับแขกมีผังที่นั่งให้เลือกสามแบบ การปรับแต่งจะบันทึกในเบราว์เซอร์ที่ใช้งาน

## การใช้งานหลังบ้านและการเผยแพร่

1. ปิดแท็บโชว์รูมรุ่นเก่า แล้วเปิด [หลังบ้าน](https://aosw001angsana.github.io/komfai/#admin) ในเครื่องและโปรไฟล์เบราว์เซอร์ที่เคยอัปโหลด ตั้งรหัสผ่านอย่างน้อย 12 ตัวอักษรสำหรับเครื่องนี้และเก็บไว้ให้ปลอดภัย
2. ใช้ลิงก์ในหน้าเข้าสู่ระบบเพื่อสร้าง GitHub fine-grained token อายุสั้นจากบัญชีเจ้าของ `aosw001Angsana` เลือก **Only select repositories → komfai** และ **Contents → Read and write** วางโทเคนเฉพาะในหน้าเว็บของคุณ ห้ามส่งในแชตหรือใส่ในโค้ด
3. กด **ยืนยันและเข้ารหัส** ระบบจะเข้ารหัสต้นฉบับเดิมในเบราว์เซอร์นี้ด้วย ระบบตรวจสิทธิ์ GitHub ทุกครั้งที่เข้าสู่ระบบ หากเลือกจำโทเคนบนเครื่องส่วนตัว ระบบจะเก็บไว้แบบเข้ารหัส เมื่อโทเคนหมดอายุ ให้เปิดช่อง GitHub แล้วกรอกโทเคนใหม่พร้อมรหัสผ่านเดิม
4. เมื่ออัปโหลดหรือเปลี่ยนโมเดล ระบบจะสร้างภาพหมุน 360° บนเครื่องแล้วเผยแพร่ข้อมูลสินค้าและรูปภาพของรุ่นนั้นอัตโนมัติ แนะนำไฟล์ GLB ที่รวมพื้นผิวและวัสดุไว้ในตัว เปิดหน้าไว้จนส่งสำเร็จ รอ [GitHub Pages](https://github.com/aosw001Angsana/komfai/actions) อัปเดต แล้วส่ง **ลิงก์สินค้า** ให้ลูกค้าได้
5. สำหรับรายการเดิมหรือรายการที่ส่งไม่สำเร็จ ให้กด **เผยแพร่ให้ทุกคน** เลือกรายการ แล้วกด **ยืนยันเผยแพร่** รายการลบต้องเลือกเอง
6. กด **สำรองแบบเข้ารหัส** ก่อนล้างข้อมูลเบราว์เซอร์หรือย้ายเครื่อง ใช้ **นำเข้าข้อมูล** และรหัสผ่านตอนสำรองเพื่อกู้ไฟล์ รองรับไฟล์สำรองรุ่นเก่าด้วย ไฟล์สำรองที่เคยดาวน์โหลดไว้ก่อนหน้านี้ยังไม่เข้ารหัส ออกจากระบบหลังใช้งาน หรือระบบจะล็อกหลังไม่มีการใช้งาน 15 นาทีเมื่อไม่มีงานที่กำลังส่ง
7. หรือกดปุ่ม **Google Drive** ในหน้าหลังบ้านเพื่อเชื่อมต่อโฟลเดอร์ส่วนตัว `3d โคมไฟ` (`nattanicha.pimpakul@gmail.com`) ระบบจะเข้ารหัสไฟล์ 3D ต้นฉบับทั้งหมดด้วย AES-256-GCM ในเบราว์เซอร์ก่อนส่งขึ้น Drive เสมอ (รองรับทั้งซิงก์อัตโนมัติหลังอัปโหลดและกู้คืนข้ามเครื่อง) โทเคน Google เก็บในหน่วยความจำเท่านั้นและถูกล้างทันทีเมื่อออกจากหลังบ้าน

**หากลืมรหัสผ่านจะกู้ไฟล์ที่เข้ารหัสไม่ได้** การย้ายเครื่องต้องใช้ข้อมูลสำรองหรือไฟล์ต้นฉบับเดิม ลูกค้าหมุนดูภาพจากหลายมุมในห้องได้ และสามารถบันทึกรูปได้ ภาพและข้อมูลที่เผยแพร่จะยังอยู่ในประวัติ Git แม้ลบออกจากหน้าร้านแล้ว

## Storage and publishing

The public storefront reads `catalog.json` and loads a transparent image sheet for the selected fixture. Each sheet contains 24 views at each of three elevations. Camera movement and the rotation control select the nearest view. Only the authenticated local browser loads the original mesh. The publisher sends product fields and rendered images to GitHub. It never sends the original model, its file name, the local password or a backup.

GitHub Pages serves a static app. GitHub authorizes writes to the repository. Each browser profile uses a separate password to encrypt local uploads, private catalog records and new backups with AES-256-GCM. A per-device random salt and PBKDF2-SHA256 with 600,000 iterations derive the key. Signing in requires the repository owner's fine-grained token, which is kept in memory by default. Use the optional encrypted token storage only on a private device.

The publisher updates `public/` and `docs/` together in a fast-forward commit on `main`. Both directories are public. Pull the latest branch before rebuilding so Vite includes the live catalog and previews. If the catalog revision changed, wait for Pages to finish deploying, reload the storefront and review the pending changes.

Run `node --test tests/*.test.js` for the security and publication checks and `npm run build` to regenerate the Pages site.
