# Luxe Delier 3D Lighting Showroom (`komfai`)

Interactive real-time **WebGPU** 3D lighting & chandelier showroom designed for [Luxe Delier](https://luxedelier.com/), built from scratch with Three.js r188 (`three/webgpu` + TSL) and Vite.

**Live Demo:** https://aosw001angsana.github.io/komfai/

## Key Features
- **8 Luxe Delier Product Categories**:
  - `Sling` (โถงบันได), `Modern Luxury`, `Classic`, `Modern`, `Ceiling Crystal`, `Ceiling`, `Wall` (กิ่งผนัง), `Floor + Table`
- **Custom 3D Model Uploader**:
  - Click or drag-and-drop `.glb`, `.gltf`, `.obj`, `.fbx`, or `.stl` files directly into any category
  - Automatic size normalization, mount-type alignment (`ceiling` / `wall` / `floor`), internal warm lighting, plus real-time Scale, Height, Rotation, and drag-to-move controls
- **2 Selectable Luxury Mansion Rooms**:
  - **Room 1 (`โถงบันไดดับเบิ้ลสเปซ`)**: Double-height foyer with sweeping curved wrought-iron grand staircase, curved mezzanine balcony, recessed circular ceiling dome with golden indirect cove LEDs, and openwork gilded arch screen
  - **Room 2 (`ห้องรับแขกโถงสูง`)**: Double-volume living salon with 2-tier stepped golden coffered ceiling, Corinthian fluted columns, twin backlit arched niches, sheer floor-to-ceiling curtains, dark fluted bar counter, and emerald-gold geometric marble inlay floor
- **Smooth Locked 60 FPS WebGPU Engine**:
  - Zero grain, zero progressive reloading; GPU TSL 24-hour sky & sunlight, Thai + English `WASD`/arrow walking controls, optional WebGPU SSGI in Settings.

## Development
```bash
npm install
npm run dev
npm run build   # builds production bundle to docs/ for GitHub Pages
```
