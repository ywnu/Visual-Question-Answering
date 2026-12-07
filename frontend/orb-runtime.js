import * as THREE from "/vendor/three/build/three.module.js";
import { GLTFLoader } from "/vendor/three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "/vendor/three/examples/jsm/environments/RoomEnvironment.js";
import { createBasirOrbController } from "./orb-controller.js";

(() => {

const canvas = document.getElementById("basirOrbCanvas");
const fallback = document.getElementById("orb");
const stageElement = canvas?.closest(".orb-stage");

if (canvas && fallback && stageElement) {
  const clamp = (value, min = 0, max = 1) =>
    Math.max(min, Math.min(max, Number(value) || 0));
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const welcome = document.getElementById("welcomeDialog");
  const live = document.getElementById("liveVisionDialog");
  const welcomeArt = welcome.querySelector(".welcome-art");
  const liveArt = live.querySelector(".live-orb-art");
  const originalNext = canvas.nextSibling;
  let activeHost = stageElement;
  let liveMicLevel = 0;
  let controller = null;
  let currentState = "idle";
  let reducedMotion = motionQuery.matches;
  let speechLevel = 0;
  let frame = 0;
  let previousTime = 0;
  let disposed = false;

  let micStream = null;
  let micContext = null;
  let micSource = null;
  let micAnalyser = null;
  let micSamples = null;
  let micStartPromise = null;
  let micToken = 0;

  async function startMicMeter() {
    if (micStream) return true;
    if (micStartPromise) return micStartPromise;
    if (!navigator.mediaDevices?.getUserMedia) return false;

    const token = ++micToken;
    micStartPromise = (async () => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (token !== micToken || disposed) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      micStream = stream;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        stopMicMeter();
        return false;
      }
      micContext = new AudioContextClass();
      await micContext.resume().catch(() => {});
      if (token !== micToken || disposed) return false;
      if (micContext.state === "closed") {
        stopMicMeter();
        return false;
      }
      micAnalyser = micContext.createAnalyser();
      micAnalyser.fftSize = 512;
      micSource = micContext.createMediaStreamSource(stream);
      micSource.connect(micAnalyser);
      micSamples = new Float32Array(micAnalyser.fftSize);
      return true;
    })()
      .catch(() => {
        if (token === micToken) stopMicMeter();
        return false;
      })
      .finally(() => {
        if (token === micToken) micStartPromise = null;
      });
    return micStartPromise;
  }

  function stopMicMeter() {
    micToken++;
    micStartPromise = null;
    micSource?.disconnect();
    micSource = null;
    micAnalyser = null;
    micSamples = null;
    if (micStream) micStream.getTracks().forEach((track) => track.stop());
    micStream = null;
    if (micContext && micContext.state !== "closed") {
      void micContext.close().catch(() => {});
    }
    micContext = null;
  }

  function readMicRms() {
    if (!micAnalyser || !micSamples) return 0;
    micAnalyser.getFloatTimeDomainData(micSamples);
    let energy = 0;
    for (let i = 0; i < micSamples.length; i++) {
      energy += micSamples[i] * micSamples[i];
    }
    return clamp(Math.sqrt(energy / micSamples.length) * 5.5);
  }

  window.BasirOrb = {
    setState(next) {
      if (!["idle", "listening", "processing", "speaking", "error"].includes(next)) return;
      currentState = next;
      controller?.setState(next);
      canvas.dataset.state = next;
      if (reducedMotion) startLoop();
    },
    setReducedMotion(value) {
      reducedMotion = !!value || motionQuery.matches;
      controller?.setReducedMotion(reducedMotion);
      startLoop();
    },
    setSpeechLevel(value) {
      speechLevel = clamp(value);
    },
    setLiveMicLevel(value) { liveMicLevel = clamp(value); },
    startMicMeter,
    stopMicMeter,
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (error) {
    console.warn("Basir Orb: WebGL is unavailable; using the SVG fallback.", error);
    window.BasirOrb = null;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 100);
  camera.position.set(0, 0, 3.65);
  camera.lookAt(0, 0, 0);

  const hemisphere = new THREE.HemisphereLight(0xf4efff, 0x55466f, 1.7);
  scene.add(hemisphere);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.25);
  keyLight.position.set(-3.5, 4.5, 5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x9bd9ed, 1.15);
  fillLight.position.set(4, 1.5, 3);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xc5a9ff, 1.8);
  rimLight.position.set(0, -3, -4);
  scene.add(rimLight);

  const stage = new THREE.Group();
  scene.add(stage);

  let environmentTarget = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    environmentTarget = pmrem.fromScene(room, 0.04);
    scene.environment = environmentTarget.texture;
    scene.environmentIntensity = 1.05;
    room.dispose();
    pmrem.dispose();
  } catch (error) {
    console.warn("Basir Orb: environment reflections could not be initialized.", error);
  }

  function resize() {
    if (disposed || canvas.hidden || !canvas.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    startLoop();
  }

  function stopLoop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
  }

  function render(now) {
    frame = 0;
    if (disposed || document.hidden || !controller) return;
    const dt = previousTime ? Math.min(0.05, (now - previousTime) / 1000) : 0;
    previousTime = now;
    controller.update(dt, activeHost === liveArt ? liveMicLevel : readMicRms(), speechLevel);
    renderer.render(scene, camera);
    if (!reducedMotion) frame = requestAnimationFrame(render);
  }

  function startLoop() {
    if (!disposed && !document.hidden && controller && !canvas.hidden && !frame) {
      frame = requestAnimationFrame(render);
    }
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stopLoop();
    canvas.hidden = true;
    fallback.hidden = false;
    activeHost.classList.remove("orb-ready");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    if (!disposed && controller) showOrb();
  });


  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoop();
      stopMicMeter();
    } else {
      startLoop();
    }
  });

  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    disposed = true;
    stopLoop();
    stopMicMeter();
    resizeObserver.disconnect();
    dialogObserver.disconnect();
    renderer.dispose();
    environmentTarget?.dispose();
  }, { once: true });

  const resizeObserver = new ResizeObserver(resize);
  // Both open and close notifications resolve against the current dialog state.
  function syncHost() {
    if (!controller || disposed || canvas.hidden) return;
    const host = welcome.open ? welcomeArt : live.open ? liveArt : stageElement;
    if (activeHost !== host) {
      activeHost.classList.remove("orb-ready");
      resizeObserver.unobserve(activeHost);
      host.insertBefore(canvas, host === stageElement ? originalNext : null);
      activeHost = host;
    }
    activeHost.classList.add("orb-ready");
    resizeObserver.observe(activeHost);
    resize();
  }
  function showOrb() {
    canvas.hidden = false;
    syncHost();
  }
  const dialogObserver = new MutationObserver(syncHost);
  for (const dialog of [welcome, live]) {
    dialogObserver.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  }
  window.addEventListener("resize", resize);

  async function loadOrb() {
    try {
      const [gltf, configResponse] = await Promise.all([
        new GLTFLoader().loadAsync("/assets/Basir_Orb_V12_Clear_State_Colors.glb"),
        fetch("/assets/orb-states.json", { cache: "no-store" }),
      ]);
      if (!configResponse.ok) throw new Error("Could not load orb-states.json");
      const config = await configResponse.json();
      if (!config?.states || !config?.transitionSeconds) {
        throw new Error("Orb state configuration is invalid");
      }

      const bounds = new THREE.Box3().setFromObject(gltf.scene);
      const dimensions = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const maxDimension = Math.max(dimensions.x, dimensions.y, dimensions.z);
      if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
        throw new Error("The GLB model has invalid dimensions");
      }
      gltf.scene.position.sub(center);
      gltf.scene.scale.setScalar(1.78 / maxDimension);

      controller = createBasirOrbController(stage, gltf.scene, config);
      controller.setReducedMotion(reducedMotion);
      controller.setState(currentState);

      if (disposed || renderer.getContext().isContextLost()) return;
      showOrb();
      window.dispatchEvent(new CustomEvent("basir-orb-ready"));
      startLoop();
    } catch (error) {
      console.warn("Basir Orb: V12 could not be loaded; using the SVG fallback.", error);
      stopLoop();
      stopMicMeter();
      window.BasirOrb = null;
      canvas.hidden = true;
      fallback.hidden = false;
      activeHost.classList.remove("orb-ready");
    }
  }

  void loadOrb();
}
})();
