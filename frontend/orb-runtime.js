import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBasirOrbController } from "./orb-controller.js";

const canvas = document.getElementById("basirOrbCanvas");
const fallback = document.getElementById("orb");
const stageElement = canvas?.closest(".orb-stage");

if (canvas && fallback && stageElement) {
  const clamp = (value, min = 0, max = 1) =>
    Math.max(min, Math.min(max, Number(value) || 0));
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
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
      if (token !== micToken || disposed || micContext.state === "closed") {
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
      if (!["idle", "listening", "processing", "speaking"].includes(next)) return;
      currentState = next;
      controller?.setState(next);
    },
    setReducedMotion(value) {
      reducedMotion = !!value || motionQuery.matches;
      controller?.setReducedMotion(reducedMotion);
    },
    setSpeechLevel(value) {
      speechLevel = clamp(value);
    },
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
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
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
    if (disposed || canvas.hidden) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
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
    controller.update(dt, readMicRms(), speechLevel);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }

  function startLoop() {
    if (!disposed && !document.hidden && controller && !frame) {
      frame = requestAnimationFrame(render);
    }
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stopLoop();
    canvas.hidden = true;
    fallback.hidden = false;
    stageElement.classList.remove("orb-ready");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoop();
      stopMicMeter();
    } else {
      startLoop();
    }
  });

  window.addEventListener("pagehide", () => {
    disposed = true;
    stopLoop();
    stopMicMeter();
    renderer.dispose();
    environmentTarget?.dispose();
  }, { once: true });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stageElement);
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

      canvas.hidden = false;
      fallback.hidden = true;
      stageElement.classList.add("orb-ready");
      resize();
      window.dispatchEvent(new CustomEvent("basir-orb-ready"));
      startLoop();
    } catch (error) {
      console.warn("Basir Orb: V12 could not be loaded; using the SVG fallback.", error);
      stopLoop();
      stopMicMeter();
      window.BasirOrb = null;
      canvas.hidden = true;
      fallback.hidden = false;
      stageElement.classList.remove("orb-ready");
    }
  }

  void loadOrb();
}
