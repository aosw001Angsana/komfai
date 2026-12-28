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

## สตูดิโอออกแบบห้อง 3D

เปิด [ออกแบบห้อง](https://aosw001angsana.github.io/komfai/#design) เลือก **งาช้าง** **สวนยามเช้า** หรือ **ยามค่ำ** แล้วเลือกผังที่นั่งหรือพิมพ์คำสั่ง ปุ่ม **ดูห้อง** จะย่อแผงควบคุมให้เห็นห้องเต็มขึ้น การทดลองออกแบบบันทึกในเบราว์เซอร์นี้เท่านั้น ย้อนกลับได้สูงสุด 20 ครั้งในแท็บเดิม

- **ปรับทันที** ใช้กฎในเครื่อง รองรับคำสั่งไทยและอังกฤษ เช่น “ห้องรับแขก โซฟาสีครีม พื้นหินอ่อน แสงอุ่น 18:30” หรือ “โถงบันได ซ่อนพรม ตอนเช้า”
- **ใช้ GPT ผ่านแชต** พิมพ์คำสั่งในแท็บ **ใช้ GPT** เลือก **คัดลอกโจทย์ไปใช้ใน ChatGPT** แล้ววางในแชต นำคำตอบ JSON มาวางแทนข้อความเดิมในโหมด **ปรับทันที** แล้วกด **ปรับห้อง** วิธีนี้ไม่ต้องใช้กุญแจ API
- **ส่งให้ GPT จากเว็บโดยตรง** สำหรับเจ้าของคลังเท่านั้น สร้าง [OpenAI API key](https://platform.openai.com/api-keys) ในโครงการที่เปิดใช้งานการเรียก API แล้วเพิ่ม [GitHub Actions secret](https://github.com/aosw001Angsana/komfai/settings/secrets/actions/new) ชื่อ `OPENAI_API_KEY` ในคลังนี้ กุญแจนี้ต่างจากโทเคนที่ใช้เข้าหลังบ้าน ห้ามใส่กุญแจในแชต ซอร์สโค้ด หรือช่องออกแบบ การใช้ API มีค่าใช้จ่ายแยกจาก ChatGPT
- เปิด [ใช้ GPT](https://aosw001angsana.github.io/komfai/#gpt) ลงชื่อเข้าใช้หลังบ้าน พิมพ์คำสั่งแล้วกด **ส่งให้ GPT** เปิดแท็บไว้ระหว่างรอ GitHub Actions การกดหยุดรอไม่ได้ยกเลิกงานที่ส่งไปแล้ว ถ้ายังไม่ได้ตั้งค่ากุญแจหรือถึงขีดจำกัด ให้ใช้โหมดปรับทันทีได้

ระบบส่งเฉพาะข้อความและค่าตกแต่งผ่าน GitHub Actions ไปยัง OpenAI ค่าตกแต่งที่ตอบกลับอ่านได้จากประวัติ Actions ของคลังสาธารณะ อย่าใส่ข้อมูลลับในคำสั่ง เว็บตรวจสี ตัวเลข รูปแบบห้อง และตัวเลือกเฟอร์นิเจอร์ทุกครั้งก่อนนำไปใช้ คำสั่งเปลี่ยนได้เฉพาะองค์ประกอบที่รองรับในฉาก โมเดล 3D และไฟล์สำรองไม่ถูกส่งไปให้ GPT

## Design integration

The owner session sends a `komfai-design` repository dispatch with a random request ID, the prompt and an allowlisted settings object. The workflow checks the sender ID and main branch. Its read-only job uses the repository secret to call the OpenAI Responses API with `gpt-5-mini` and storage disabled. The public result job name contains compact, validated settings or a short status. The viewer matches the request ID and owner before applying any changes. The browser can use public Actions metadata when its token has only Contents access. Use a fine-grained token with additional Actions read access if anonymous API requests are rate limited.

The model cannot run code, load URLs, change the selected product or publish a catalog. A `check: true` client payload tests secret availability without making a billable request. Keep review controls on workflow and script changes, as anyone who can change code running with a repository secret could potentially access it.

## การใช้งานหลังบ้านและการเผยแพร่

1. ปิดแท็บโชว์รูมรุ่นเก่า แล้วเปิด [หลังบ้าน](https://aosw001angsana.github.io/komfai/#admin) ในเครื่องและโปรไฟล์เบราว์เซอร์ที่เคยอัปโหลด ตั้งรหัสผ่านอย่างน้อย 12 ตัวอักษรสำหรับเครื่องนี้และเก็บไว้ให้ปลอดภัย
2. ใช้ลิงก์ในหน้าเข้าสู่ระบบเพื่อสร้าง GitHub fine-grained token อายุสั้นจากบัญชีเจ้าของ `aosw001Angsana` เลือก **Only select repositories → komfai** และ **Contents → Read and write** วางโทเคนเฉพาะในหน้าเว็บของคุณ ห้ามส่งในแชตหรือใส่ในโค้ด
3. กด **ยืนยันและเข้ารหัส** ระบบจะเข้ารหัสต้นฉบับเดิมในเบราว์เซอร์นี้ด้วย ระบบตรวจสิทธิ์ GitHub ทุกครั้งที่เข้าสู่ระบบ หากเลือกจำโทเคนบนเครื่องส่วนตัว ระบบจะเก็บไว้แบบเข้ารหัส เมื่อโทเคนหมดอายุ ให้เปิดช่อง GitHub แล้วกรอกโทเคนใหม่พร้อมรหัสผ่านเดิม
4. เมื่ออัปโหลดหรือเปลี่ยนโมเดล ระบบจะสร้างภาพหมุน 360° บนเครื่องแล้วเผยแพร่ข้อมูลสินค้าและรูปภาพของรุ่นนั้นอัตโนมัติ แนะนำไฟล์ GLB ที่รวมพื้นผิวและวัสดุไว้ในตัว เปิดหน้าไว้จนส่งสำเร็จ รอ [GitHub Pages](https://github.com/aosw001Angsana/komfai/actions) อัปเดต แล้วส่ง **ลิงก์สินค้า** ให้ลูกค้าได้
5. สำหรับรายการเดิมหรือรายการที่ส่งไม่สำเร็จ ให้กด **เผยแพร่ให้ทุกคน** เลือกรายการ แล้วกด **ยืนยันเผยแพร่** รายการลบต้องเลือกเอง
6. กด **สำรองแบบเข้ารหัส** ก่อนล้างข้อมูลเบราว์เซอร์หรือย้ายเครื่อง ใช้ **นำเข้าข้อมูล** และรหัสผ่านตอนสำรองเพื่อกู้ไฟล์ รองรับไฟล์สำรองรุ่นเก่าด้วย ไฟล์สำรองที่เคยดาวน์โหลดไว้ก่อนหน้านี้ยังไม่เข้ารหัส ออกจากระบบหลังใช้งาน หรือระบบจะล็อกหลังไม่มีการใช้งาน 15 นาทีเมื่อไม่มีงานที่กำลังส่ง

**หากลืมรหัสผ่านจะกู้ไฟล์ที่เข้ารหัสไม่ได้** การย้ายเครื่องต้องใช้ข้อมูลสำรองหรือไฟล์ต้นฉบับเดิม ลูกค้าหมุนดูภาพจากหลายมุมในห้องได้ และสามารถบันทึกรูปได้ ภาพและข้อมูลที่เผยแพร่จะยังอยู่ในประวัติ Git แม้ลบออกจากหน้าร้านแล้ว

## Storage and publishing

The public storefront reads `catalog.json` and loads a transparent image sheet for the selected fixture. Each sheet contains 24 views at each of three elevations. Camera movement and the rotation control select the nearest view. Only the authenticated local browser loads the original mesh. The publisher sends product fields and rendered images to GitHub. It never sends the original model, its file name, the local password or a backup.

GitHub Pages serves a static app. GitHub authorizes writes to the repository. Each browser profile uses a separate password to encrypt local uploads, private catalog records and new backups with AES-256-GCM. A per-device random salt and PBKDF2-SHA256 with 600,000 iterations derive the key. Signing in requires the repository owner's fine-grained token, which is kept in memory by default. Use the optional encrypted token storage only on a private device.

The publisher updates `public/` and `docs/` together in a fast-forward commit on `main`. Both directories are public. Pull the latest branch before rebuilding so Vite includes the live catalog and previews. If the catalog revision changed, wait for Pages to finish deploying, reload the storefront and review the pending changes.

Run `node --test tests/*.test.js` for the security and publication checks and `npm run build` to regenerate the Pages site.
