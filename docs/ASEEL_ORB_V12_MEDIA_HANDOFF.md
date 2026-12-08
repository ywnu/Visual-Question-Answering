# BASIR — Aseel | Orb V12 media handoff (8 Dec 2026)

## Scope
New work only: produce five independent transparent Orb V12 state clips and five matching stills from the approved Blender model. Do not rebuild BASIR, redesign the orb or logo, repeat already-completed work, or merge the older orb branches. Functional voice/camera/VQA/HTTPS work remains with the frontend/backend owners. Do not change their files. The current release already contains a five-state Three.js orb; media is supplemental (presentation/fallback), not a replacement for that runtime. Any production integration must be coordinated after the media is reviewed.

## Start here
Clone the new branch into a separate folder:
```sh
git clone --branch feature/aseel-orb-v12-media --single-branch https://github.com/ywnu/Visual-Question-Answering.git BASIR-Aseel
cd BASIR-Aseel
git status
```
Base: feature/basir-final-release @ b9ef4156d38c72a9049d2a86d23010793d7afa7c. No old branches merged.

## Source inventory
Already in this branch (read only for this assignment):
- `frontend/assets/Basir_Orb_V12_Clear_State_Colors.glb` — existing runtime mesh.
- `frontend/assets/orb-states.json` — current five-state config, authoritative for state values.
- `frontend/orb-controller.js`, `frontend/orb-runtime.js` — existing motion/audio/runtime.
- `frontend/index.html`, `frontend/style.css`, existing SVG fallback and logo — do not replace.
Editable Blender reference (already hosted on a separate historical branch; download separately, do not merge or overwrite files):
- [Basir_Orb_V12_Clear_State_Colors.blend](https://github.com/ywnu/Visual-Question-Answering/blob/feature/basir-orb-v12/models/Basir_Orb_V12_Clear_State_Colors.blend)
- [Original V12 reference README](https://github.com/ywnu/Visual-Question-Answering/blob/feature/basir-orb-v12/docs/orb-v12/README.txt)
The historical Blender file exists but its five-state completeness has NOT been verified. Request the latest approved local .blend from the owner before final renders. Historical files/settings are references, not new deliverables. Do not regenerate V12 from the old four-state build script.
Known local candidates on owner's Windows PC: `C:\Users\Diyam\Downloads\Basir_Orb_V12_Working_Copy.blend` (previously lacked an Error marker); `C:\Users\Diyam\Basir_Orb_V12_Clear_State_Colors\Basir_Orb_V12_Clear_State_Colors.blend`. Open a copy; never overwrite originals. Existing local exports should be reviewed and reused only if they satisfy all requirements. If an approved Error Blender state is missing, use the existing five-state GLB/config as visual reference; coordinate an Error state on a copy, preserve original material/geometry and get approval before final export.

## Agreed design and motion
Original V12 Clear State Colors / Deep Quality; preserve the silk/pearl geometry, material, vertex colors, folds, reflections, lighting, framing and current logo. No AI-generated substitute, no alternative orb, no background, no camera orbit/rolling/tumbling. Centered upright axial spin only (Blender Z, Three.js Y). Preserve smooth 0.8 s state transitions in the live runtime; do not bake cross-state changes into individual clips.

| State | Display color | Rotation (rad/s) | Visual behavior |
|---|---|---:|---|
| idle | #C9B8F3 | +0.1745329252 | Pearl lavender, gentle spin |
| listening | #51458F | -0.2094395102 | Dark indigo, softer folds, reverse spin; live pulse driven by mic RMS |
| processing | #46BFD2 | +0.3141592654 | Cyan/turquoise, deepest irregular folds, smooth not jagged |
| speaking | #E98AA5 | +0.5235987756 | Rose/coral, faster spin; live pulse driven by assistant TTS RMS |
| error | #B94A70 | 0 | Error morph, muted dark rose/red; no rotation, no pulse, no moving camera |

Colors are reference display values, not flat recoloring. The recorded config includes pulse parameters; real audio-responsive scaling belongs to the live controller, not fabricated audio in clips. Error must represent genuine errors in the app, not loading or idle; media work does not modify app state logic.

## New deliverables
Five separate clips and five matching transparent stills: idle, listening, processing, speaking, error. Error clip holds the same still pose for its entire duration. Others rotate at agreed speed/direction. Do not change speeds to force a 360-degree turn in an arbitrary short clip.
Suggested export defaults (not previously approved as fixed requirements): 8–10 seconds per clip at 30 fps, 1080×1080 video; 1400×1400 PNG stills, RGBA, 16-bit where supported. Original high-quality still settings: Cycles, 160 samples, denoise. Transparent film. Render to RGBA PNG sequence first; encode an alpha-capable WebM VP9 or ProRes 4444 as supported, verify alpha against light/dark backgrounds. Ordinary H.264 MP4 does not preserve transparency. An opaque MP4 is not the requested master. If a truly seamless loop is needed, preserve motion speed and choose duration accordingly (full rotation: idle 36 s, listening 30 s reverse, processing 20 s, speaking 12 s). Do not claim a short partial rotation is seamless. Keep framing consistent and no clipped edges.
Proposed isolated output layout:
```
media/orb-v12/
  idle.png        idle.webm
  listening.png   listening.webm
  processing.png  processing.webm
  speaking.png    speaking.webm
  error.png       error.webm
  README.md       # actual formats, lengths, settings, source provenance and QA
```
Use actual extension if another alpha-capable format is chosen. Do not commit huge intermediate sequences, cache folders, duplicate old assets, credentials or virtual environments. For large media coordinate Git LFS or shared delivery rather than pushing oversized binaries.

## Acceptance / handover
- Check all five names/colors, real V12 shape, transparency, edge quality, matching scale, and correct spin direction/speed.
- Check error is entirely still; no unintended Idle_Return substituted for Error.
- Check desktop/mobile playback in target browsers; report which formats actually worked, and any performance or alpha issues.
- Keep real runtime reduced-motion, SVG fallback, state labels and screen reader announcements intact. No app edits needed to test media separately.
- Submit new files on this branch only and share a commit/PR for review; do not merge yourself.
- Priority: deliver correct stills and sample clips first if render time is limited; report completed vs pending, do not call partial assets final.

## Team boundary
Aseel: media/visual QA. Frontend owner: voice commands, camera, TTS, concise answers and live integration. Backend owner: Qwen/service. After separate work is reviewed, team tests full Arabic visual call on HTTPS/mobile. Do not block the voice demo on media rendering; existing 3D runtime remains the baseline.
