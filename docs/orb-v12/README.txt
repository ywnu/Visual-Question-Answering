BASIR ORB V12 — CLEAR STATE COLORS / DEEP PROCESSING

This is a separate V12 build. V10 and V11 are not deleted or overwritten.

Design retained:
- Same V5-inspired silk/pearl orb, geometry, folds, studio lighting and glossy finish.
- Same four states: Idle, Listening, Processing and Speaking.
- Same centered vertical-axis spin (no rolling) and smooth 0.8-second state transitions.
- Same deeper, irregular Processing folds from V11.

State color distinction:
- Idle: original pearl-lavender appearance (#C9B8F3 family).
- Listening: clearly darker indigo (#51458F family), with softened folds and reverse slow spin.
- Processing: icy turquoise/cyan (#46BFD2 family), with the deepest irregular folds.
- Speaking: warm rose/coral (#E98AA5 family), with the faster axial spin.
The colors are applied as stronger material tints while preserving the pearl vertex-color pattern, highlights and reflections.

Quality:
- Frame samples use LINEAR interpolation between pre-smoothed values to prevent Bezier overshoot.
- Final Cycles render: 1400 x 1400, 160 samples, denoising, transparent PNG, 16-bit output.
- Viewport playback uses Material Preview rather than Cycles per-frame rendering.

Blender preview:
- Timeline markers: Idle 1, Listening 241, Processing 481, Speaking 721, Idle 961.
- 30 fps; each state transition blends over 0.8 seconds.
- Press Space in the Timeline to preview. Use F12 for a high-quality still render of the current frame.
- Listening and Speaking audio response in the web controller requires real RMS input.

Web handoff:
- Basir_Orb_V12_Clear_State_Colors.glb: one mesh with morph targets and vertex colors.
- orb-states.json: state values, display colors and transition duration.
- orb-controller.js: Three.js controller. Call setState('idle'|'listening'|'processing'|'speaking') from actual app state events.
- Call update(deltaSeconds, micRms, speechRms) every animation frame. micRms and speechRms are normalized RMS values from the microphone and assistant playback.
- Three.js stage is Y-up and rotates only around Y. Do not rotate X or Z for the orb spin.
- Keep visible text labels and screen-reader status announcements. Honor reduced motion. Stop rendering when hidden.

No API keys, network requests, or external services are used.

Browser integration:
- frontend/orb-runtime.js loads the GLB and JSON, renders the model with Three.js, and keeps the SVG orb as a fallback.
- Three.js 0.180.0 and its GLTFLoader/RoomEnvironment modules are loaded from jsDelivr. The first 3D load therefore requires an internet connection; if WebGL, the CDN, or the GLB fails, the original SVG remains visible.
- The orb follows the existing app states through window.BasirOrb.setState(...). State transitions use the 0.8-second transition in orb-states.json.
- TTS playback sends its locally measured time-domain RMS level to the orb. While speech recognition is active, a separate audio-only getUserMedia stream measures microphone RMS locally. That meter is never uploaded and is stopped when recognition ends, the page is hidden, or the call ends.
- Orb scaling is audio-driven only: microphone RMS during Listening and assistant playback RMS during Speaking. Idle and Processing do not run an independent scale pulse.
- The runtime honors the app's reduced-motion preference, caps renderer pixel ratio at 2, resizes with the voice card, and stops its render loop when the page is hidden.

Manual integration checks:
1. Open the site on HTTPS in a WebGL-capable browser with internet access.
2. Confirm the V12 orb loads instead of voice-orb.svg and that all four state colors are visually distinct.
3. Trigger Idle, Listening, Processing and Speaking. Confirm the model changes state smoothly without snapping.
4. Speak quietly and loudly. Confirm Listening scales with microphone level; play a TTS answer and confirm Speaking scales with playback level.
5. Enable reduced motion, hide/show the tab, and test a browser without WebGL. Confirm motion stops and the SVG fallback remains usable.
