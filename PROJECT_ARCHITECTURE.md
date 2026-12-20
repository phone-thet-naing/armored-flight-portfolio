# PROJECT_ARCHITECTURE.md

Single source of truth for the 3D armored-hero open-world portfolio.
**Mandatory update rule:** every architectural change, feature addition, behavior-changing bug fix or tuning change must be reflected here in the same change as the code. If code and this file disagree, this file is wrong and must be fixed immediately.

_Last updated: 2026-12-20 — v1.0 initial build._

---

## 1. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Rendering | **Three.js r187** (vanilla, ES modules) | Full control over the render loop, no framework overhead, smallest bundle. React Three Fiber was considered and rejected: the app has one long-lived scene and a small DOM HUD, so React adds weight without benefit. |
| Build / dev server | **Vite 8** | Instant dev server, ES module native, one-command production build. |
| Post-processing | `EffectComposer` + `UnrealBloomPass` + `OutputPass` (three/addons) | Neon/emissive glow for arc reactor, thrusters, signs. |
| Sky | `Sky` addon (physically based atmosphere + built-in procedural clouds) | Golden-hour look with zero texture downloads. |
| Assets | **100 % procedural** (geometry, canvas-generated textures) | Instant load, no broken model/texture links. |
| HUD | Plain DOM + CSS (glassmorphism), one 2D `<canvas>` for the radar | Crisp text, accessible links, cheap. |
| Tests | `puppeteer-core` smoke test against headless Chrome (`scripts/smoke.mjs`) | Verifies boot, flight input, warp, proximity cards. |

Optional single-file build (`npm run build:single`) uses `vite-plugin-singlefile` to inline everything into one `index.html`.

## 2. Folder / module structure

```
index.html                  Entry HTML: canvas container + HUD skeleton
src/
  main.js                   Bootstrap: builds scene, player, HUD; owns the RAF loop
  styles.css                All HUD / overlay styling
  config.js                 Every tunable number (physics, camera, world, FX)
  data/portfolio.js         Portfolio content (edit this to personalize)
  core/
    input.js                Keyboard + pointer-drag state, double-tap detection
    state.js                Tiny global app state (mode, paused, activeLandmark)
  world/
    environment.js          Renderer, scene, sky, sun, fog, env map, stars, bloom composer
    terrain.js              Island mesh, height function, water, roads
    landmarks.js            Builds the 5 districts; exports landmark registry + colliders
    city.js                 Instanced filler buildings (cityscape)
    particles.js            Thruster particle pool + ambient motes
    textures.js             Canvas texture helpers (text signs, windows, icons)
  player/
    armor.js                Procedural armored-hero mesh (rig of primitives)
    controller.js           Flight physics, collisions, autopilot, animation pose
    followCam.js            Third-person follow camera
  ui/
    hud.js                  HUD wiring: speed/alt readout, warp menu, legend, title screen
    radar.js                Circular radar renderer (2D canvas)
    cards.js                Proximity card + "Read More" modal
scripts/smoke.mjs           Headless smoke test
```

Module rule: `world/*` and `player/*` never touch the DOM; `ui/*` never touches Three.js objects except reading positions. `main.js` is the only place they meet.

## 3. Scene graph & world layout

Units: 1 unit = 1 metre. +Y up. North = -Z. Water level `y = -1.5`. Island plateau `y = 0`.

```
Scene
├─ Sky (scale 10 000)            golden hour sun: elevation 5°, azimuth 60° (east-southeast), sun disc hidden
├─ Stars (Points, r=4 500)       faint, additive
├─ DirectionalLight "sun"        shadow camera follows player (±90 m box, 2048² map)
├─ HemisphereLight               sky #ffd2a6 / ground #20304a, 0.6
├─ Water (Plane 6 000², 160 seg) vertex waves via onBeforeCompile
├─ Island (radial mesh, R≈240)   flat plateau, sloped beach, noise coastline
├─ Roads (emissive strips)       hub → each district
├─ City (InstancedMesh ×~140)    filler towers with lit windows
├─ Landmarks group
│   ├─ Hub (About)               (0, 0, 0)
│   ├─ Skyscraper district       towers at (-55,0,-170), (0,0,-185), (55,0,-170)
│   ├─ Tech Hub dome (Skills)    (175, 0, 10)
│   ├─ Project Gallery           floating island centre (-180, 45, 10)
│   └─ Comms Tower (Contact)     (10, 0, 180)
├─ Clouds: rendered inside the Sky shader
├─ Ambient motes (Points)        follow player, wrap in a 120 m cube
├─ Thruster particles (Points)   pooled, 1 200 particles
└─ Player (Group)
```

### Landmark registry (`landmarks.js` → `landmarks[]`)

| id | section | anchor (x,y,z) | interaction radius | autopilot approach point |
|---|---|---|---|---|
| `about` | about | (0, 8, 0) | 32 | (0, 5, 24) |
| `exp-0` | experience | (-55, 32, -170) | 38 | (-55, 36, -134) |
| `exp-1` | experience | (0, 44, -185) | 38 | (0, 51, -149) |
| `exp-2` | experience | (55, 32, -170) | 38 | (55, 36, -134) |
| `skills` | skills | (175, 18, 10) | 55 | (127, 20, 10) |
| `proj-0` | projects | (-171, 58, -12) | 40 | (-137, 57, -12) |
| `proj-1` | projects | (-171, 58, 32) | 40 | (-137, 57, 32) |
| `contact` | contact | (10, 40, 180) | 42 | (10, 66, 142) |

Proximity metric (`landmarkDistance`): horizontal distance to the anchor combined with how far the player is outside the landmark's vertical band `[yMin, yMax]`, so tall towers trigger at any altitude along their height. Tower heights: outer 80 m, centre 110 m. Player spawns at (0, 1.6, 22) facing north toward the monument (monument pedestal sits at (0, 0, -6)).

Number of experience towers and project monoliths is driven by `portfolio.js` (up to 5 each); positions are computed by the layout functions, the table shows the default 3 + 2.

Quick-warp targets per section: about → `about`, experience → `exp-0`, skills → `skills`, projects → `proj-0`, contact → `contact`.

### Colliders
Axis-aligned boxes and spheres in `landmarks.colliders` + city boxes. Player is a sphere of radius 1.2; resolution = push out along minimum penetration axis and zero the inward velocity component. Ground: `y ≥ terrainHeight(x,z) + 1.1` (or water level + 1.1). Ceiling `y ≤ 320`. Soft world boundary: horizontal radius 520, beyond which a spring pushes the player back.

## 4. Lighting & atmosphere

- Tone mapping `ACESFilmic`, exposure 0.9, sRGB output.
- Sky: turbidity 6, rayleigh 2.2, mie 0.0025 / G 0.75, built-in clouds. Sun disc is hidden (it bloomed the whole frame when faced). Sun azimuth 60° keeps the sun behind the camera at the Project Gallery, whose screens face east.
- Sky radiance is scaled by `skyScale` 0.25 (shader patch in `environment.js`) so the sky stays under the bloom threshold and only emissive accents glow. Without this the whole frame blooms white.
- Sun: `#ffc38a`, intensity 2.4, from sky sun direction. Hemisphere fill 0.6.
- Env map: PMREM of the Sky → `scene.environment` (critical for metallic armor).
- Fog: `FogExp2 #c98d74`, density 0.0018.
- Bloom: strength 0.4, radius 0.4, threshold 1.0 (linear HDR), half resolution.
- Point lights (physical units): hub core 15 (25 active), lab core 25 (45 active), gallery underside 40, arc reactor 5–9.
- Emissive palette: cyan `#38e1ff` (UI/arc/repulsors), amber `#ffb347` (thrusters core), magenta `#ff4fd8` (projects), lime `#7dff9b` (skills), gold `#ffd166` (hub).

## 5. Character rig (`armor.js`)

Height ≈ 2.1 m. Root group origin at hips (pelvis), feet at y = -1.0, head top at y ≈ +1.1.

| Part | Geometry | Material |
|---|---|---|
| Helmet | sphere r 0.2 scaled (1, 1.15, 1.05) | red metal |
| Faceplate | sphere segment r 0.205, front | gold metal |
| Eye slits | 2 boxes 0.07×0.018 | emissive white-cyan |
| Torso | capsule r 0.27 len 0.35, scaled z 0.75 | red |
| Chest plate / abs | boxes | gold |
| Arc reactor | circle r 0.07 + ring | emissive cyan + PointLight (2, 3 m) |
| Shoulders | spheres r 0.13 | red |
| Upper/lower arms | capsules r 0.07/0.065 len 0.26 | red / gold |
| Hands | box 0.09×0.11×0.05 + palm disc | gold + emissive cyan repulsor |
| Thighs / shins | capsules r 0.1/0.085 len 0.34/0.32 | red / gold |
| Boots | box 0.12×0.1×0.22 + sole disc | red + emissive amber thruster |

Materials: red `#a3121b` metalness 0.85 roughness 0.32; gold `#d8a636` metalness 1.0 roughness 0.28; envMapIntensity 1.2.
Joints are nested groups (`shoulderL → elbowL → handL`, `hipL → kneeL → footL`) so poses are rotations only.

Poses (blended by `flightBlend` 0…1 = |forward speed| / maxSpeed):
- **Hover**: upright, arms angled ~22° out, knees slightly bent, bob ±0.12 m at 0.8 Hz.
- **Flight**: body pitched forward up to 70° (boost 82°), arms back along body, legs straight, feet pointed.
- Palms always face along the body's −Y axis (down when hovering, backward when flying), so repulsor particles push the right way in both poses.
- **Bank**: roll = clamp(−lateralVel × 0.035 − yawRate × 0.25, ±0.6 rad).

## 6. Flight physics (`controller.js`, values in `config.js`)

| Param | Value |
|---|---|
| maxSpeed | 26 m/s |
| boostSpeed | 72 m/s |
| verticalSpeed | 16 m/s |
| accel (exp. smoothing rate) | 3.0 /s |
| decel rate (no input) | 1.8 /s |
| boost FOV | 60° → 74° |
| double-tap window | 280 ms |
| heading turn rate | 7 rad/s (smoothed toward camera yaw) |

Input → wish direction: forward follows camera yaw **and** 60 % of camera pitch (fly where you look); strafe is horizontal; Space/E up, Shift/Q down. Velocity smoothly approaches `wish × speed` with frame-rate independent exponential smoothing: `v += (target − v)·(1 − e^(−rate·dt))`. dt clamped to 1/20 s.

**Autopilot** (quick-warp): quadratic Bézier from current position to the landmark approach point, control point = midpoint raised to `max(y0, y1) + 0.25·distance` (≥ 30 m). Duration = clamp(distance / 55, 2.5, 7) s, smoothstep easing. Any movement key cancels it. Thrusters run at boost intensity during warp, camera yaw eases toward travel direction.

## 7. Camera (`followCam.js`)

- Spherical offset around player: distance 8 (boost 10), yaw/pitch controlled by click-and-drag (0.0045 rad/px). `pitch` is the camera's elevation above the player: default 0.18, clamped to [−0.45, 1.1] rad. Drag right turns right, drag down tilts the view down.
- Look target: player + (0, 1.0, 0).
- Position smoothing rate 14 /s, kept ≥ 0.8 m above terrain/water.
- On "Initialize Flight" the camera yaw snaps to the player heading. During the title screen the camera orbits the hub at radius 60 m.
- FOV lerps toward boost FOV.

## 8. HUD / UI layout

| Element | Position | Notes |
|---|---|---|
| Title overlay | full screen, over live scene | name, title, **Initialize Flight** button; camera slowly orbits hub behind it |
| Identity + telemetry | top-left | name, speed (m/s), altitude, mode (HOVER / FLIGHT / BOOST / AUTOPILOT) |
| Quick-warp bar | top-centre, collapsible | About · Experience · Skills · Projects · Contact |
| Radar | top-right, 170 px circle | heading-up; range 300 m; landmark dots coloured by section, clamped to edge with ring when out of range; north tick |
| Proximity card | right side, 380 px glass card | slides in when within a landmark radius; never pauses the scene |
| Read More modal | centre | pauses simulation (rendering continues with frozen physics); Esc / ✕ closes |
| Controls legend | bottom-left badge | WASD · Space/E · Shift/Q · C/double-W · Drag |
| Toast | bottom-centre | e.g. "Approaching: Skills Lab" |

Style: translucent `rgba(6,18,30,.55)`, 1 px `#38e1ff55` borders, backdrop blur 12 px, `JetBrains Mono`/`ui-monospace` stack (no web font download).

### State (`core/state.js`)
```
{ mode: 'title' | 'flight', paused: boolean, activeLandmarkId: string|null,
  autopilot: null | { from, ctrl, to, t, duration, targetId } }
```

## 9. Portfolio data schema (`src/data/portfolio.js`)

```js
{
  profile:   { name, title, tagline, location, bio, resumeUrl, avatarInitials },
  experience:[{ company, role, years, location, summary, highlights: [string],
               metrics: [{ label, value }], stack: [string], url }],
  skills:    [{ category, items: [{ name, level /*0-100*/ }] }],
  projects:  [{ name, description, longDescription, stack: [string],
               metrics: [{ label, value }], links: [{ label, url }] }],
  contact:   { email, github, linkedin, message }
}
```
Placeholders use the `[Your Name]` bracket convention from the brief. Experience: 1–5 entries (one tower each). Projects: 1–5 (one monolith each). Skills: first 12 item names become orbiting cubes.

## 10. Effects & performance

- Thruster particles: one `Points` with a custom shader (per-particle size + alpha), additive blending, 1 200-slot ring buffer. Emitters: 2 boots (always when flying/hovering), 2 palms (hover + boost). Emission rate scales with thrust; particles inherit 85 % of player velocity so the jet stays short.
- Particle point size is capped at 28 px and particles fade out within 1.5–7 m of the camera; global alpha 0.5. These caps exist because the boost trail streams straight at the chase camera and otherwise whites out the frame.
- Ambient motes: 500 points in a 120 m cube that wraps around the player, twinkle in shader.
- Pixel ratio capped at 1.75. Shadows only from sun, map 2048, frustum follows player.
- One loop (`renderer.setAnimationLoop`) in `main.js`; delta time from `performance.now()`, clamped to 1/20 s.
- `window.__portfolio` exposes `{ state, player, warpTo, step }` for debugging/tests.

## 11. Delivery & scripts

- `npm run dev` — dev server.
- `npm run build` — static build to `dist/`.
- `npm run build:single` — single self-contained `dist-single/index.html`.
- `npm run smoke` — build must exist; runs headless test and writes screenshots to `scripts/out/`.

## 12. Change log

| Date | Change |
|---|---|
| 2026-12-20 | v1.0 initial architecture and implementation. |
| 2026-12-20 | Tuning after first smoke test: sky scaling + exposure/bloom retune, dimmer landmark lights, particle size cap + near-camera fade, camera follow rate 14 and boost distance 10, spawn moved to z=22, gallery interaction radius 30→40, camera yaw reset on start, palm orientation fix, sun moved to azimuth 60° with disc hidden and weaker Mie halo to remove glare. |
