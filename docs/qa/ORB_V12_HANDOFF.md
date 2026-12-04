# Basir Orb V12 — Blender to Web Handoff

**Asset branch:** `feature/basir-orb-v12-assets`  
**Package:** `basir-orb/Basir_Orb_V12_Clear_State_Colors_Package.zip`  
**Status:** Blender build package documented; final generated asset and website integration still require local verification.

## Current separation

The deployed/current frontend still references `frontend/assets/voice-orb.svg`. The V12 Blender package is separate and does not replace the web orb automatically. Keep the existing SVG working until the generated Blender asset has been rendered, exported, inspected, and integrated on a separate change.

## Four states to preserve

| State | Intended color | Shape | Motion |
|---|---|---|---|
| Idle | Pearl lavender `#C9B8F3` | Original smooth silk/pearl design | Very slow rotation around its own upright axis |
| Listening | Deep indigo `#51458F` | Same design, darker and with softer folds | Slow reverse axial rotation; pulse follows live microphone RMS |
| Processing | Icy turquoise `#46BFD2` | Clearly deeper, more irregular folds | Controlled axial rotation |
| Speaking | Warm rose/coral `#E98AA5` | Original design with regular folds | Faster axial rotation; pulse follows assistant playback RMS |

These colors and behaviors describe the V12 package brief. Confirm the final render against the approved Basir identity before treating them as locked brand values.

## Required visual behavior

- Transitions between states must blend smoothly; do not hard-cut from one mesh/state to another.
- Rotation must be around the orb's own upright local axis. It must not look like the orb is rolling or tumbling.
- Listening and Speaking both pulse from the **actual audio level**: louder audio increases scale slightly; quieter audio reduces it. Do not use a constant decorative pulse.
- Listening and Speaking must use the correct input source: microphone RMS for Listening, assistant playback RMS for Speaking.
- Keep motion slow and restrained in Idle and Listening; Speaking may be faster but must remain comfortable.
- Under reduced-motion settings, preserve a clear textual state and non-motion status cue.

## Blender build and export checklist

1. Open Blender 5.3+ and run the V12 script from the package README.
2. Confirm the generated scene contains the orb, active camera, lights, and all four state markers.
3. Confirm no default cube or unrelated startup object obscures the orb.
4. Preview every state on its marker and inspect the transitions, not just a single still frame.
5. Confirm the surface is smooth and detailed at final render quality; inspect for seams, pinching, clipping, and excessive displacement.
6. Render a still from each of the four states and compare their silhouettes and colors side by side.
7. Save the editable `.blend` and export the `.glb` from the same approved scene.
8. Re-open the exported `.glb` in a clean scene or a minimal Three.js viewer to confirm it is valid and visually matches Blender.
9. Confirm the state shapes/animation data needed by the web controller survive export. If a feature does not export, document it rather than assuming it will work in the browser.
10. Keep the original Blender project and current website SVG as backups until the GLB passes integration testing.

## Web integration acceptance

- [ ] Load the GLB using the web renderer's supported loader.
- [ ] Map app states exactly: `idle`, `listening`, `processing`, `speaking`.
- [ ] Blend between states without a visible pop or geometry jump.
- [ ] Drive Listening pulse from microphone RMS and Speaking pulse from assistant audio RMS.
- [ ] Rotate around the correct local axis; no rolling/tumbling.
- [ ] Keep color, silhouette, and state label understandable; never rely on color alone.
- [ ] Respect `prefers-reduced-motion` and the in-app reduced-motion preference.
- [ ] Test desktop, tablet, and phone performance. Provide a lightweight fallback if the GLB is too expensive.
- [ ] Compare final web output with approved Blender renders before replacing `voice-orb.svg`.

## Do not mark V12 complete until

- The generated `.blend` and `.glb` are both saved and re-open successfully.
- Four distinct states are visible and transitions work.
- Rotation is axial, not rolling.
- Audio-level pulsing uses real RMS data in both Listening and Speaking.
- The asset is integrated and tested in the actual Basir frontend.
