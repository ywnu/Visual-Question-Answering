// Exercise the shipped controller and state presets without a microphone or GPU.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createBasirOrbController } from "../frontend/orb-controller.js";

const config = JSON.parse(await readFile(new URL("../frontend/assets/orb-states.json", import.meta.url)));
let scale, axis, tint;
const stage = { add() {}, rotation: { set(...v) { axis = v; } }, scale: { setScalar(v) { scale = v; } } };
const mesh = {
  isMesh: true, name: "test", morphTargetDictionary: { Listening: 0, Processing: 1, Error: 2 },
  morphTargetInfluences: [0, 0, 0],
  geometry: { getAttribute() { return {count: 3, itemSize: 3}; }, setAttribute() {} },
  material: { clone() { return {color: {setRGB(...v) { tint = v; }}}; } }
};
const orb = createBasirOrbController(stage, { traverse(visit) { visit(mesh); } }, config);
function frames(mic, speech, count = 160) {
  for (let i=0; i<count; i++) orb.update(1/60, mic, speech);
  assert.equal(axis[0], 0);
  assert.equal(axis[2], 0);
}
for (const name of ["idle", "listening", "processing", "speaking", "error"]) {
  orb.setState(name);
  frames(0, 0);
  const start = axis[1];
  frames(0, 0);
  assert.equal(Math.sign(start-axis[1]), Math.sign(config.states[name].speed));
  assert.ok(Math.abs(scale-1) < 0.000001);
  for (let i=0;i<3;i++) assert.ok(Math.abs(tint[i]-config.states[name].tint[i])<1e-8);
  assert.equal(mesh.morphTargetInfluences[2], name === "error" ? 1 : 0);
  frames(name === "listening" ? 0 : 1, name === "speaking" ? 0 : 1);
  assert.ok(Math.abs(scale-1)<1e-6, "wrong audio source changed size");
  frames(1, 1);
  assert.equal(scale > 1.0001, name === "listening" || name === "speaking");
  orb.setReducedMotion(true);
  const frozen = axis[1];
  frames(1, 1);
  assert.deepEqual(axis, [0, frozen, 0]);
  assert.equal(scale, 1);
  orb.setReducedMotion(false);
}
console.log("PASS: five authored states, axis and direction, correct audio inputs, silence, error morph, reduced motion");
