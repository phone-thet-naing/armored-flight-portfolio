# Armored Flight Portfolio

A 3D open-world portfolio you fly through as a red-and-gold armored hero. Built with Three.js + Vite, 100 % procedural assets (no model or texture downloads).

## Quick start

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # static site in dist/  (deploy anywhere: Netlify, Vercel, GitHub Pages)
npm run build:single   # one self-contained dist-single/index.html
npm run smoke          # headless test (needs Chrome; set CHROME_PATH if not /usr/bin/google-chrome)
```

## Personalize

Edit **`src/data/portfolio.js`**: name, title, bio, jobs (1–5 towers), skills (first 12 become orbiting cubes), projects (1–5 monoliths) and contact links. Everything in the world and HUD is generated from that file.

## Controls

| Action | Keys |
|---|---|
| Fly | W A S D / arrow keys |
| Up / down | Space or E / Shift or Q |
| Boost | hold C, or double-tap and hold W |
| Look / steer | click and drag |
| Autopilot | WARP menu at the top |
| Close detail view | Esc |

## Architecture

See **`PROJECT_ARCHITECTURE.md`**: the single source of truth for structure, world layout, physics, camera, HUD and data schema. Update it in the same change as any code change.
