// Basir Orb V12 controller — Three.js / GLTFLoader
// micRms and speechRms must be real normalized audio RMS values (0..1).
export function createBasirOrbController(stage, gltfScene, config) {
  const meshes = [];
  gltfScene.traverse(o => {
    if (o.isMesh && o.morphTargetDictionary &&
        'Listening' in o.morphTargetDictionary && 'Processing' in o.morphTargetDictionary) {
      meshes.push(o);
    }
  });
  if (!meshes.length) throw new Error('Basir V12 morph targets are missing from GLB');
  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) throw new Error('Basir Orb expects one material per mesh');
    mesh.material = mesh.material.clone();

    // Restore the original Blender V12 vertex colors.
    const authoredColors = mesh.geometry.getAttribute('color_1');
    const positions = mesh.geometry.getAttribute('position');

    if (
      authoredColors &&
      positions &&
      authoredColors.count === positions.count &&
      (authoredColors.itemSize === 3 || authoredColors.itemSize === 4)
    ) {
      mesh.geometry.setAttribute('color', authoredColors);
      mesh.material.vertexColors = true;
      mesh.material.needsUpdate = true;
      console.info('Basir Orb: V12 vertex colors enabled:', mesh.name);
    } else {
      console.warn('Basir Orb: COLOR_1 unavailable or invalid:', mesh.name);
    }

  }
  stage.add(gltfScene);
  const states = config.states;
  const clone = s => ({ morph: [...s.morph], tint: [...s.tint], displayColor: s.displayColor || '#C9B8F3', speed: s.speed, pulse: s.pulse, pulseHz: s.pulseHz || 0 });
  let name = 'idle';
  let current = clone(states.idle), from = clone(current), target = clone(current);
  let elapsed = config.transitionSeconds;
  let angle = 0, micEnvelope = 0, speechEnvelope = 0, time = 0, reducedMotion = false;
  const clamp = (v, lo=0, hi=1) => Math.max(lo, Math.min(hi, Number(v) || 0));
  const lerp = (a,b,t) => a + (b-a)*t;
  const smooth = t => t*t*(3-2*t);
  function setState(next) {
    if (!states[next] || next === name) return;
    // Start from the current interpolated values; never snap back to a preset.
    from = clone(current);
    target = clone(states[next]);
    name = next;
    elapsed = 0;
  }
  function update(dt, micRms=0, speechRms=0) {
    dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    time += dt;
    elapsed += dt;
    const rawT = reducedMotion ? 1 : clamp(elapsed / config.transitionSeconds);
    const t = smooth(rawT);
    current = {
      morph: from.morph.map((v,i)=>lerp(v,target.morph[i],t)),
      tint: from.tint.map((v,i)=>lerp(v,target.tint[i],t)),
      speed: lerp(from.speed,target.speed,t),
      pulse: lerp(from.pulse,target.pulse,t),
      pulseHz: lerp(from.pulseHz,target.pulseHz,t),
      displayColor: rawT >= 1 ? target.displayColor : from.displayColor
    };
    const micTarget = name === 'listening' ? clamp(micRms) : 0;
    const speechTarget = name === 'speaking' ? clamp(speechRms) : 0;
    micEnvelope = lerp(micEnvelope,micTarget,1-Math.exp(-dt*(micTarget>micEnvelope?20:8)));
    speechEnvelope = lerp(speechEnvelope,speechTarget,1-Math.exp(-dt*(speechTarget>speechEnvelope?20:8)));
    const audio = name === 'listening' ? micEnvelope : (name === 'speaking' ? speechEnvelope : 0);
    if (!reducedMotion) angle += current.speed * dt;
    stage.rotation.set(0, -angle, 0); // upright spin around the orb's vertical axis; no rolling
    // Scale changes only with live audio during Listening or Speaking.
    const audioPulse = current.pulse * audio;
    const scale = reducedMotion ? 1 : 1 + audioPulse;
    stage.scale.setScalar(scale);
    for (const mesh of meshes) {
      const d = mesh.morphTargetDictionary, inf = mesh.morphTargetInfluences;
      inf[d.Listening] = current.morph[0];
      if (d.Error !== undefined) {
        inf[d.Error] = current.morph[2] || 0;
      }
      inf[d.Processing] = current.morph[1] + (name === 'processing' && !reducedMotion ? 0.012*Math.sin(time*1.5) : 0);
      mesh.material.color.setRGB(current.tint[0],current.tint[1],current.tint[2]);
    }
  }
  function setReducedMotion(value) { reducedMotion = !!value; if (reducedMotion) stage.scale.setScalar(1); }
  return { setState, update, setReducedMotion, getState:()=>name };
}
