// Basir Orb V12 controller — Three.js / GLTFLoader
// micRms and speechRms must be real normalized audio RMS values (0..1).
export function createBasirOrbController(stage, gltfScene, config) {
  const meshes = [];
  gltfScene.traverse(o => {
    if (o.isMesh && o.morphTargetDictionary &&
        config.morphTargets.every(target => target in o.morphTargetDictionary)) {
      meshes.push(o);
    }
  });
  if (!meshes.length) {
    throw new Error(`Basir V12 GLB must contain morph targets: ${config.morphTargets.join(', ')}`);
  }
  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) throw new Error('Basir Orb expects one material per mesh');
    mesh.material = mesh.material.clone();
  }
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
    if (!Object.hasOwn(states, next) || next === name) return;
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
    const isError = name === 'error';
    if (!reducedMotion && !isError) angle += current.speed * dt;
    stage.rotation.set(0, -angle, 0); // upright spin around the orb's vertical axis; no rolling
    const idleBreath = name === 'idle' && !reducedMotion ? 0.006 * Math.sin(time * 1.4) : 0;
    const audioPulse = current.pulse * audio;
    const previewPulse = (name === 'processing' && !reducedMotion) ? 0.004 * Math.sin(time * 2.1) : 0;
    const scale = reducedMotion || isError ? 1 : 1 + idleBreath + audioPulse + previewPulse;
    stage.scale.setScalar(scale);
    for (const mesh of meshes) {
      const d = mesh.morphTargetDictionary, inf = mesh.morphTargetInfluences;
      inf[d.Listening] = current.morph[0];
      inf[d.Processing] = current.morph[1] + (name === 'processing' && !reducedMotion ? 0.012*Math.sin(time*1.5) : 0);
      inf[d.Error] = current.morph[2];
      mesh.material.color.setRGB(current.tint[0],current.tint[1],current.tint[2]);
    }
  }
  function setReducedMotion(value) { reducedMotion = !!value; if (reducedMotion) stage.scale.setScalar(1); }
  update(0);
  stage.add(gltfScene);
  return { setState, update, setReducedMotion, getState:()=>name };
}
