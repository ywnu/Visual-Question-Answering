"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    storageKey = "basir.preferences.v1";
  const defaults = {
    language: "ar",
    voice: "female",
    speed: 1,
    autoRead: false,
    guidance: true,
    screenReader: false,
    contrast: false,
    motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    fontSize: 1,
    onboarded: false,
  };
  let prefs = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && typeof saved === "object") {
      for (const k of Object.keys(defaults))
        if (typeof saved[k] === typeof defaults[k]) prefs[k] = saved[k];
    }
  } catch {}
  prefs.language = ["ar", "en"].includes(prefs.language)
    ? prefs.language
    : "ar";
  prefs.voice = ["female", "male"].includes(prefs.voice)
    ? prefs.voice
    : "female";
  prefs.speed = Math.min(1.2, Math.max(0.7, prefs.speed));
  prefs.fontSize = [1, 1.15, 1.3].includes(prefs.fontSize) ? prefs.fontSize : 1;
  const state = {
    image: null,
    imageUrl: null,
    imageRevision: 0,
    request: null,
    requestId: 0,
    baseState: "idle",
    speaking: false,
    listening: false,
    recognition: null,
    camera: null,
    cameraToken: 0,
    liveActive: false,
    liveStream: null,
    liveCameraToken: 0,
    liveCameraEnabled: false,
    liveCameraOpening: false,
    liveFacing: "environment",
    liveMicEnabled: false,
    liveMicStream: null,
    liveMicToken: 0,
    liveTurns: [],
    livePlayback: 0,
    liveVoiceEpoch: 0,
    liveLastSound: 0,
    liveMeterStop: null,
    liveSpeechAt: 0,
    liveLoudSamples: 0,
    liveStarted: 0,
    liveListening: false,
    liveRecognition: null,
    liveRestartTimer: 0,
    liveRecognitionStartTimer: 0,
    liveRecognitionRetries: 0,
    liveBusy: false,
    liveRequest: null,
    history: [],
    answer: null,
    health: null,
    statusKey: null,
    statusError: false,
    returnFocus: null,
    healthTimer: 0,
  };
  const liveFaults = new Set();
  const t = (key) => window.BASIR_I18N[prefs.language][key] || key;
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      notify("storageUnavailable", { speak: false });
    }
  }
  // Keep the orb's angular position when a conversation changes direction.
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  let angle = 0, velocity = 0, targetVelocity = 0, rotationFrame = 0, previousFrame = 0;
  function rotateOrb(now) {
    const dt = previousFrame ? Math.min(0.05, (now - previousFrame) / 1000) : 0;
    previousFrame = now;
    velocity += (targetVelocity - velocity) * (1 - Math.exp(-dt * 9));
    angle = (angle + velocity * dt) % 360;
    $("orb").style.setProperty("--orb-angle", angle + "deg");
    if (targetVelocity || Math.abs(velocity) > 0.5) rotationFrame = requestAnimationFrame(rotateOrb);
    else rotationFrame = previousFrame = velocity = 0;
  }
  function updateOrbMotion(value) {
    window.BasirOrb?.setReducedMotion(prefs.motion || motionPreference.matches || document.hidden);
    if (prefs.motion || motionPreference.matches || document.hidden) {
      cancelAnimationFrame(rotationFrame);
      rotationFrame = previousFrame = velocity = targetVelocity = 0;
      return;
    }
    targetVelocity = { listening: 56, speaking: -56, processing: 22 }[value] || 0;
    if (!rotationFrame && targetVelocity) rotationFrame = requestAnimationFrame(rotateOrb);
  }
  motionPreference.addEventListener("change", () => updateOrbMotion($("voiceCard").dataset.state));
  function setState(next) {
    state.baseState = next;
    renderState();
  }
  function renderState() {
    const value = (state.liveActive && liveFaults.size) || state.baseState === "error"
      ? "error"
      : state.listening || state.liveListening
      ? "listening"
      : state.speaking
        ? "speaking"
        : state.baseState;
    $("voiceCard").dataset.state = value;
    $("voiceCard").toggleAttribute("data-processing", state.baseState === "processing");
    updateOrbMotion(value);
    window.BasirOrb?.setState(value === "success" ? "idle" : value);
    $("stateBadge").textContent = t(value);
    $("voiceButton").setAttribute("aria-pressed", String(state.listening || state.liveListening));
    $("voiceButton").setAttribute(
      "aria-label",
      t(state.listening ? "stopListening" : "askVoice"),
    );
    $("voiceHint").textContent = t(
      state.listening || state.liveListening ? "listening" : "tapToSpeak",
    );
    $("voiceButton").disabled = state.baseState === "processing";
  }
  window.addEventListener("basir-orb-ready", renderState);
  const speech = new BasirSpeech({
    getPrefs: () => prefs,
    onState: (value) => {
      state.speaking = value;
      if (state.liveActive) {
        if (value) pauseIdleReminder();
        else resumeIdleReminder();
      }
      if (value && state.liveActive) {
        state.liveSpeechAt = performance.now();
        state.liveLoudSamples = 0;
        setLiveStatus(t("liveSpeaking"));
      }
      renderState();
    },
    onLevel: (value) => {
      $("voiceCard").style.setProperty("--audio-level", String(value));
      window.BasirOrb?.setSpeechLevel(value);
    },
    onNotice: (key) => {
      if (state.liveActive) { setLiveStatus(t(key)); return; }
      if ($("welcomeDialog").open) $("welcomeAudioStatus").textContent = t(key);
      else if (state.statusKey) {
        $("voiceProvider").textContent = t(key);
        announce(t(state.statusKey), state.statusError);
      } else notify(key, { speak: false });
    },
  });
  function announce(message, error = false) {
    const target = $(error ? "liveError" : "liveStatus");
    $("liveStatus").textContent = "";
    $("liveError").textContent = "";
    requestAnimationFrame(() => {
      target.textContent = message;
    });
  }
  function notify(key, { error = false, speak = true, persist = true } = {}) {
    state.statusKey = key;
    state.statusError = error;
    $("statusMessage").textContent = t(key);
    $("statusBox").hidden = !persist;
    $("statusBox").classList.toggle("error", error);
    $("retryHealth").hidden = ![
      "backendUnavailable",
      "modelNotReady",
      "requestFailed",
      "timeout",
    ].includes(key);
    if (error) setState("error");
    else if (state.baseState === "error") setState("idle");
    if (prefs.screenReader || !prefs.guidance || !speak)
      announce(t(key), error);
    if (speak && !state.listening && !state.liveListening) speech.speak(t(key));
  }
  function applyLanguage() {
    document.documentElement.lang = prefs.language;
    document.documentElement.dir = prefs.language === "ar" ? "rtl" : "ltr";
    document.title =
      prefs.language === "ar"
        ? "Basir | بصير — مساعدك البصري"
        : "Basir | Your visual companion";
    document
      .querySelectorAll("[data-i18n]")
      .forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document
      .querySelectorAll("[data-label]")
      .forEach((el) => el.setAttribute("aria-label", t(el.dataset.label)));
    document
      .querySelectorAll("[data-i18n-label]")
      .forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nLabel)));
    document
      .querySelectorAll("[data-placeholder]")
      .forEach((el) => (el.placeholder = t(el.dataset.placeholder)));
    $("languageToggle").innerHTML =
      prefs.language === "ar"
        ? 'English <svg class="icon"><use href="#i-globe"/></svg>'
        : 'العربية <svg class="icon"><use href="#i-globe"/></svg>';
    $("languageToggle").lang = prefs.language === "ar" ? "en" : "ar";
    $("languageToggle").setAttribute(
      "aria-label",
      prefs.language === "ar" ? "Switch to English" : "التبديل إلى العربية",
    );
    $("preview").alt = t("imagePreview");
    if (state.statusKey) $("statusMessage").textContent = t(state.statusKey);
    renderState();
    renderHealth();
    renderHistory();
    updateVoiceProvider();
  }
  function applyPrefs() {
    document.body.classList.toggle("high-contrast", prefs.contrast);
    document.body.classList.toggle("no-motion", prefs.motion);
    document.documentElement.style.setProperty("--scale", prefs.fontSize);
    document.querySelectorAll("[data-pref]").forEach((el) => {
      const v = prefs[el.dataset.pref];
      if (el.type === "checkbox") el.checked = v;
      else el.value = String(v);
    });
    for (const input of document.querySelectorAll('[data-pref="speed"]')) renderRate(input);
    $("autoRead").disabled = $("welcomeAutoRead").disabled = prefs.screenReader;
    $("guidance").disabled = prefs.screenReader;
    applyLanguage();
    BasirChoices.sync();
  }
  function renderRate(input) {
    const value = Number(input.value);
    const formatted = new Intl.NumberFormat(prefs.language).format(value);
    $(input.id + "Value").textContent = formatted + "×";
    input.setAttribute("aria-valuetext", formatted + " " + t("rateUnit"));
    input.style.setProperty("--progress", ((value - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100) + "%");
  }
  document.querySelectorAll('[data-pref="speed"]').forEach(input =>
    input.addEventListener("input", () => renderRate(input)),
  );
  function updateVoiceProvider() {
    const natural =
      speech.voiceAvailability[prefs.language + "_" + prefs.voice];
    $("voiceProvider").textContent = t(
      natural ? "elevenVoice" : "browserVoice",
    );
  }
  function stopRecognition() {
    if (state.recognition) {
      const rec = state.recognition;
      state.recognition = null;
      rec.abort();
    }
    state.listening = false;
    window.BasirOrb?.stopMicMeter();
    renderState();
  }
  function changePreference(key, value) {
    if (
      key === "language" ||
      key === "voice" ||
      key === "speed" ||
      key === "screenReader" ||
      key === "guidance" ||
      key === "autoRead"
    )
      speech.stop();
    if (key === "language" || key === "screenReader") stopRecognition();
    prefs[key] = value;
    if (key === "screenReader" && value) {
      prefs.autoRead = false;
      prefs.guidance = false;
    }
    applyPrefs();
    save();
  }
  document
    .querySelectorAll("[data-pref]")
    .forEach((el) =>
      el.addEventListener("change", () =>
        changePreference(
          el.dataset.pref,
          el.type === "checkbox"
            ? el.checked
            : el.type === "range" || el.dataset.pref === "fontSize"
              ? Number(el.value)
              : el.value,
        ),
      ),
    );
  $("languageToggle").addEventListener("click", () =>
    changePreference("language", prefs.language === "ar" ? "en" : "ar"),
  );
  function showWelcome() {
    closeSettings();
    speech.stop();
    $("welcomeAudioStatus").textContent = "";
    if (!$("welcomeDialog").open) $("welcomeDialog").showModal();
    BasirChoices.focus("welcomeLanguage");
  }
  function completeWelcome() {
    speech.stop();
    prefs.onboarded = true;
    save();
    $("welcomeDialog").close();
    $("uploadButton").focus();
  }
  $("startButton").addEventListener("click", completeWelcome);
  $("welcomeDialog").addEventListener("cancel", () => {
    prefs.onboarded = true;
    save();
    speech.stop();
  });
  $("restartWelcome").addEventListener("click", showWelcome);
  $("enableAudio").addEventListener("click", async () => {
    stopRecognition();
    const ok = await speech.speak(t("welcomeSpeech"), { manual: true });
    if (ok) $("welcomeAudioStatus").textContent = t("audioReady");
  });
  for (const id of ["previewVoice", "welcomePreview"])
    $(id).addEventListener("click", () => {
      stopRecognition();
      speech.speak(t("voiceSample"), { manual: true });
    });
  $("stopAudio").addEventListener("click", () => {
    speech.stop(true);
    stopRecognition();
  });
  function showHelp() {
    speech.stop();
    stopRecognition();
    $("helpDialog").showModal();
  }
  $("instructions").addEventListener("click", showHelp);
  $("helpButton").addEventListener("click", showHelp);
  $("closeHelp").addEventListener("click", () => $("helpDialog").close());
  $("helpDialog").addEventListener("close", () => speech.stop());
  $("readInstructions").addEventListener("click", () =>
    speech.speak([t("help1"), t("help2"), t("help3")].join(" "), {
      manual: true,
    }),
  );
  function openSettings() {
    if (innerWidth > 1100) return;
    state.returnFocus = document.activeElement;
    $("settingsPanel").classList.add("open");
    $("settingsPanel").setAttribute("role", "dialog");
    $("settingsPanel").setAttribute("aria-modal", "true");
    $("settingsBackdrop").hidden = false;
    $("openSettings").setAttribute("aria-expanded", "true");
    $("main").inert = true;
    document.querySelector(".topbar").inert = true;
    document.body.style.overflow = "hidden";
    $("closeSettings").focus();
  }
  function closeSettings() {
    if (!$("settingsPanel").classList.contains("open")) return;
    BasirChoices.close();
    $("settingsPanel").classList.remove("open");
    $("settingsPanel").removeAttribute("role");
    $("settingsPanel").removeAttribute("aria-modal");
    $("settingsBackdrop").hidden = true;
    $("openSettings").setAttribute("aria-expanded", "false");
    $("main").inert = false;
    document.querySelector(".topbar").inert = false;
    document.body.style.overflow = "";
    state.returnFocus?.focus();
  }
  $("openSettings").addEventListener("click", openSettings);
  $("closeSettings").addEventListener("click", closeSettings);
  $("settingsBackdrop").addEventListener("click", closeSettings);
  window.addEventListener("resize", () => {
    if (innerWidth > 1100) closeSettings();
  });
  document.addEventListener("keydown", (event) => {
    if ($("liveVisionDialog").open) return;
    if (event.key === "Escape") {
      speech.stop();
      stopRecognition();
      closeSettings();
    }
    if (event.key === "Tab" && $("settingsPanel").classList.contains("open")) {
      const items = [
        ...$("settingsPanel").querySelectorAll(
          "button:not(:disabled),select,input:not(:disabled),a",
        ),
      ].filter((el) => el.getClientRects().length);
      const first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  function invalidateRequest() {
    state.requestId++;
    state.request?.abort();
    state.request = null;
    $("askButton").disabled = false;
    $("vqaForm").removeAttribute("aria-busy");
  }
  function clearAnswer() {
    state.answer = null;
    $("answer").hidden = true;
    $("answer").textContent = "";
    $("answerEmpty").hidden = false;
    $("answerActions").hidden = true;
    $("answerMeta").textContent = "";
  }
  async function handleImage(file, captured = false) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify("invalidImage", { error: true });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify("imageTooLarge", { error: true });
      return;
    }
    const revision = ++state.imageRevision;
    const url = URL.createObjectURL(file);
    const probe = new Image();
    try {
      probe.src = url;
      await probe.decode();
      if (probe.naturalWidth * probe.naturalHeight > 20_000_000)
        throw new Error("pixels");
    } catch {
      URL.revokeObjectURL(url);
      notify("invalidImage", { error: true });
      return;
    }
    if (revision !== state.imageRevision) {
      URL.revokeObjectURL(url);
      return;
    }
    invalidateRequest();
    speech.stop();
    stopRecognition();
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    state.image = file;
    state.imageUrl = url;
    $("preview").src = url;
    $("imageName").textContent = file.name;
    $("previewArea").hidden = false;
    $("uploadEmpty").hidden = true;
    clearAnswer();
    setState("idle");
    notify(captured ? "imageCaptured" : "imageSelected");
    $("question").focus();
  }
  for (const id of ["uploadButton", "replaceImage"])
    $(id).addEventListener("click", () => {
      $("image").value = "";
      $("image").click();
    });
  $("image").addEventListener("change", (event) =>
    handleImage(event.target.files[0]),
  );
  $("removeImage").addEventListener("click", () => {
    state.imageRevision++;
    invalidateRequest();
    speech.stop();
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    state.image = null;
    state.imageUrl = null;
    $("preview").removeAttribute("src");
    $("previewArea").hidden = true;
    $("uploadEmpty").hidden = false;
    $("image").value = "";
    clearAnswer();
    setState("idle");
    notify("imageRemoved");
    $("uploadButton").focus();
  });
  for (const name of ["dragenter", "dragover"])
    $("dropzone").addEventListener(name, (e) => {
      e.preventDefault();
      $("dropzone").classList.add("drag-over");
    });
  $("dropzone").addEventListener("dragleave", (e) => {
    if (!$("dropzone").contains(e.relatedTarget))
      $("dropzone").classList.remove("drag-over");
  });
  $("dropzone").addEventListener("drop", (e) => {
    e.preventDefault();
    $("dropzone").classList.remove("drag-over");
    handleImage(e.dataTransfer.files[0]);
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => e.preventDefault());
  function stopCamera() {
    state.cameraToken++;
    state.camera?.getTracks().forEach((track) => track.stop());
    state.camera = null;
    $("cameraVideo").srcObject = null;
    $("capturePhotoBtn").disabled = true;
  }
  $("openCameraBtn").addEventListener("click", async () => {
    speech.stop();
    stopRecognition();
    if (!navigator.mediaDevices?.getUserMedia || !isSecureContext) {
      notify("cameraUnavailable", { error: true });
      return;
    }
    stopCamera();
    const token = state.cameraToken;
    $("cameraDialog").showModal();
    $("cameraStatus").textContent = t("cameraStarting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      if (token !== state.cameraToken || !$("cameraDialog").open) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      state.camera = stream;
      $("cameraVideo").srcObject = stream;
      await $("cameraVideo").play();
      $("capturePhotoBtn").disabled = false;
      $("cameraStatus").textContent = t("cameraReady");
      speech.speak(t("cameraReady"));
    } catch (error) {
      if (token !== state.cameraToken) return;
      const key =
        error.name === "NotAllowedError"
          ? "cameraDenied"
          : error.name === "NotFoundError"
            ? "cameraMissing"
            : "cameraError";
      $("cameraStatus").textContent = t(key);
      notify(key, { error: true });
    }
  });
  $("closeCameraBtn").addEventListener("click", () =>
    $("cameraDialog").close(),
  );
  $("cameraDialog").addEventListener("close", () => {
    stopCamera();
    speech.stop();
    $("openCameraBtn").focus();
  });
  $("capturePhotoBtn").addEventListener("click", () => {
    const video = $("cameraVideo");
    if (!video.videoWidth) {
      $("cameraStatus").textContent = t("cameraNotReady");
      return;
    }
    const token = state.cameraToken;
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 1600 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * ratio);
    canvas.height = Math.round(video.videoHeight * ratio);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob || token !== state.cameraToken) return;
        $("cameraDialog").close();
        handleImage(
          new File([blob], "basir-photo.jpg", { type: "image/jpeg" }),
          true,
        );
      },
      "image/jpeg",
      0.9,
    );
  });
  $("voiceButton").addEventListener("click", () => {
    speech.stop();
    if (state.recognition) {
      if (state.listening) state.recognition.stop();
      else stopRecognition();
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || !isSecureContext) {
      notify("voiceUnsupported", { error: true });
      return;
    }
    let rec;
    try { rec = new Recognition(); }
    catch { notify("voiceError", { error: true }); return; }
    state.recognition = rec;
    rec.lang = prefs.language === "ar" ? "ar-SA" : "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    const previous = $("question").value;
    let final = "",
      failed = false;
    rec.onstart = () => {
      if (state.recognition !== rec) return;
      state.listening = true;
      setState("idle");
      void window.BasirOrb?.startMicMeter();
      announce(t("listening"));
    };
    rec.onresult = (event) => {
      if (state.recognition !== rec) return;
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        if (event.results[i].isFinal) final = event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      $("question").value = (final || interim || previous).slice(0, 1000);
    };
    rec.onerror = (event) => {
      if (state.recognition !== rec) return;
      failed = true;
      state.listening = false;
      window.BasirOrb?.stopMicMeter();
      const key =
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "voiceDenied"
          : event.error === "no-speech"
            ? "noSpeech"
            : event.error === "network"
              ? "voiceNetwork"
              : "voiceError";
      notify(key, { error: true });
    };
    rec.onend = () => {
      if (state.recognition !== rec) return;
      state.recognition = null;
      state.listening = false;
      window.BasirOrb?.stopMicMeter();
      renderState();
      if (final) {
        notify("voiceCaptured");
        $("question").focus();
      } else if (!failed) {
        $("question").value = previous;
        notify("voiceEnded");
      }
    };
    try {
      rec.start();
    } catch {
      state.recognition = null;
      state.listening = false;
      window.BasirOrb?.stopMicMeter();
      notify("voiceError", { error: true });
    }
  });
  const errorKeys = {
    backend_unavailable: "backendUnavailable",
    model_not_ready: "modelNotReady",
    language_unavailable: "arabicUnavailable",
    invalid_image: "invalidImage",
    image_too_large: "imageTooLarge",
    empty_question: "emptyQuestion",
    question_too_long: "questionTooLong",
    busy: "busy",
    inference_failed: "inferenceError",
    invalid_answer: "invalidResponse",
    rate_limited: "rateLimited",
    live_requires_qwen: "liveQwen",
  };

  // Live Vision reuses the existing /ask and /tts endpoints. The camera stays
  // local; one current frame is submitted only after a spoken question ends.
  function liveFault(source, active) {
    if (active) liveFaults.add(source);
    else liveFaults.delete(source);
    renderState();
  }
  function setLiveStatus(message) {
    $("liveCallStatus").textContent = message;
  }
  function updateLiveControls() {
    const cameraOn = state.liveActive && state.liveCameraEnabled && !!state.liveStream;
    $("liveCameraToggle").setAttribute("aria-pressed", String(cameraOn));
    $("liveCameraLabel").textContent = t(cameraOn ? "liveTurnCameraOff" : "liveTurnCameraOn");
    $("liveCameraToggle").setAttribute("aria-label", t(cameraOn ? "liveTurnCameraOff" : "liveTurnCameraOn"));
    $("liveMicToggle").setAttribute("aria-pressed", String(state.liveMicEnabled));
    $("liveMicLabel").textContent = t(state.liveMicEnabled ? "liveMuteMic" : "liveUnmuteMic");
    $("liveMicToggle").setAttribute("aria-label", t(state.liveMicEnabled ? "liveMuteMic" : "liveUnmuteMic"));
    $("liveCameraOff").hidden = cameraOn;
    $("liveFlipCamera").disabled = !cameraOn;
    $("liveSend").disabled = !cameraOn || state.liveBusy;
    document.querySelector(".live-video-tag").hidden = !cameraOn;
    $("liveMicToggle").disabled = !isSecureContext;
  }
  function releaseLiveMic() {
    state.liveMeterStop?.();
    state.liveMeterStop = null;
    window.BasirOrb?.setLiveMicLevel(0);
    state.liveMicToken++;
    state.liveRecognitionRetries = 0;
    state.liveMicEnabled = false;
    stopLiveRecognition();
    state.liveMicStream?.getTracks().forEach(track => track.stop());
    state.liveMicStream = null;
    updateLiveControls();
  }
  async function acquireLiveMic() {
    releaseLiveMic();
    const token = state.liveMicToken;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }, video: false
      });
      if (!state.liveActive || token !== state.liveMicToken) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      state.liveMicStream = stream;
      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) throw new Error("Missing microphone track");
      state.liveMeterStop = BasirMicMeter(stream, level => {
        window.BasirOrb?.setLiveMicLevel(level * 5.5);
        const now = performance.now();
        if (level > .035) state.liveLastSound = now;
        if (state.liveListening) $("liveVisionDialog").style.setProperty("--mic-level", Math.min(1, level * 5));
        if (!state.speaking || !state.livePlayback || now - state.liveSpeechAt < 650) return;
        if (stream.getAudioTracks()[0]?.getSettings().echoCancellation !== true) return;
        state.liveLoudSamples = level > .13 ? state.liveLoudSamples + 1 : 0;
        if (state.liveLoudSamples >= 3) interruptLiveSpeech();
      });
      state.liveMicEnabled = true;
      audioTrack.addEventListener("ended", () => {
        if (state.liveMicStream !== stream) return;
        releaseLiveMic();
        liveFault("mic", true);
        setLiveStatus(t("liveMicPaused"));
      }, { once: true });
      updateLiveControls();
      startLiveRecognition();
    } catch (error) {
      if (!state.liveActive || token !== state.liveMicToken) return;
      releaseLiveMic();
      liveFault("mic", true);
      setLiveStatus(t(error.name === "NotAllowedError" ? "liveMicDenied" : "voiceError"));
    }
  }
  function stopLiveCamera() {
    state.liveCameraToken++;
    state.liveCameraOpening = false;
    const stream = state.liveStream;
    state.liveStream = null;
    state.liveCameraEnabled = false;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    $("liveVideo").srcObject = null;
    updateLiveControls();
  }
  async function openLiveCamera(facingMode, switchFrom) {
    if (!state.liveActive || !navigator.mediaDevices?.getUserMedia || !isSecureContext) {
      liveFault("camera", true);
      setLiveStatus(t("cameraUnavailable"));
      return false;
    }
    const token = ++state.liveCameraToken;
    state.liveCameraOpening = true;
    const previous = state.liveStream;
    state.liveStream = null;
    state.liveCameraEnabled = false;
    if (previous) previous.getTracks().forEach((track) => track.stop());
    $("liveVideo").srcObject = null;
    updateLiveControls();
    setLiveStatus(t("liveCallConnecting"));
    try {
      const video = { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 960 } };
      // USB and virtual cameras often have a device ID but no facing mode.
      if (switchFrom?.deviceId && !switchFrom.facingMode && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (!state.liveActive || token !== state.liveCameraToken) return false;
        const other = devices.find(d => d.kind === "videoinput" && d.deviceId && d.deviceId !== switchFrom.deviceId);
        if (other) video.deviceId = { exact: other.deviceId };
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
      if (!state.liveActive || token !== state.liveCameraToken) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      state.liveStream = stream;
      state.liveFacing = stream.getVideoTracks()[0]?.getSettings().facingMode || facingMode;
      state.liveCameraEnabled = true;
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener("ended", () => {
          if (!state.liveActive || state.liveStream !== stream) return;
          state.liveStream = null;
          state.liveCameraEnabled = false;

          $("liveVideo").srcObject = null;
          stopLiveRecognition();
          updateLiveControls();
          liveFault("camera", true);
          setLiveStatus(t("cameraError"));
          scheduleListening();
        }, { once: true });
      }
      $("liveVideo").srcObject = stream;
      await $("liveVideo").play();
      if (token !== state.liveCameraToken || !state.liveActive) return false;
      updateLiveControls();
      liveFault("camera", false);
      setLiveStatus(t("liveReady"));
      return true;
    } catch (error) {
      if (token !== state.liveCameraToken || !state.liveActive) return false;
      const failedStream = state.liveStream;
      state.liveStream = null;
      state.liveCameraEnabled = false;

      if (failedStream) failedStream.getTracks().forEach((track) => track.stop());
      $("liveVideo").srcObject = null;
      updateLiveControls();
      const key = error.name === "NotAllowedError"
        ? "cameraDenied"
        : error.name === "NotFoundError"
          ? "cameraMissing"
          : "cameraError";
      liveFault("camera", true);
      setLiveStatus(t(key));
      return false;
    } finally {
      if (token === state.liveCameraToken) state.liveCameraOpening = false;
    }
  }
  const idleReminderDelay = 45000;
  const silence = { timer: 0, deadline: 0, remaining: idleReminderDelay, notified: false, inSpeech: false };
  function pauseIdleReminder() {
    if (!silence.timer) return;
    clearTimeout(silence.timer);
    silence.timer = 0;
    silence.remaining = Math.max(0, silence.deadline - performance.now());
  }
  function resetIdleReminder() {
    pauseIdleReminder();
    silence.remaining = idleReminderDelay;
    if (silence.notified) $("liveIdleNotice").textContent = "";
    silence.notified = false;
  }
  function resumeIdleReminder() {
    if (silence.timer || silence.notified || silence.inSpeech || !state.liveListening || !canListenInCall()) return;
    silence.deadline = performance.now() + silence.remaining;
    const timer = setTimeout(() => {
      if (silence.timer !== timer) return;
      pauseIdleReminder();
      if (!state.liveListening || !canListenInCall() || silence.inSpeech) return;
      silence.notified = true;
      const message = t("liveIdleNotice");
      $("liveIdleNotice").textContent = message;
      void speakInCall(message, prefs.language, true);
    }, Math.ceil(silence.remaining));
    silence.timer = timer;
  }
  const recognitionRetryDelays = [1000, 2000, 4000];
  function canListenInCall() {
    return state.liveActive && state.liveMicEnabled && !state.liveCameraOpening &&
      !document.hidden && !state.liveBusy && !state.livePlayback && !state.speaking;
  }
  function stopLiveRecognition() {
    pauseIdleReminder();
    silence.inSpeech = false;
    clearTimeout(state.liveRecognitionStartTimer);
    state.liveRecognitionStartTimer = 0;
    clearTimeout(state.liveRestartTimer);
    state.liveRestartTimer = 0;
    const rec = state.liveRecognition;
    state.liveRecognition = null;
    state.liveListening = false;
    if (rec) {
      rec.onstart = rec.onspeechstart = rec.onspeechend = rec.onresult = rec.onerror = rec.onend = null;
      try { rec.abort(); } catch {}
    }
    renderState();
  }
  function retryLiveRecognition() {
    stopLiveRecognition();
    if (!canListenInCall()) return;
    liveFault("mic", true);
    const delay = recognitionRetryDelays[state.liveRecognitionRetries];
    if (delay === undefined) {
      releaseLiveMic();
      setLiveStatus(t("liveRecognitionPaused"));
      return;
    }
    state.liveRecognitionRetries++;
    setLiveStatus(t("liveReconnecting").replace("{n}", String(state.liveRecognitionRetries)));
    scheduleListening(delay);
  }
  function startLiveRecognition() {
    if (!canListenInCall() || state.liveRecognition || state.liveRestartTimer) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || !isSecureContext) {
      releaseLiveMic();
      liveFault("mic", true);
      setLiveStatus(t("liveMicUnsupported"));
      return;
    }
    let rec;
    try {
      rec = new Recognition();
    } catch {
      releaseLiveMic();
      liveFault("mic", true);
      setLiveStatus(t("voiceError"));
      return;
    }
    state.liveRecognition = rec;
    let listeningFrom = null;
    rec.lang = prefs.language === "ar" ? "ar-SA" : "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => {
      if (state.liveRecognition !== rec) return;
      clearTimeout(state.liveRecognitionStartTimer);
      state.liveRecognitionStartTimer = 0;
      listeningFrom = performance.now();
      state.liveListening = true;
      liveFault("mic", false);
      setLiveStatus(t("liveListening"));
      resumeIdleReminder();
    };
    rec.onspeechstart = () => {
      if (state.liveRecognition !== rec) return;
      state.liveLastSound = performance.now();
      silence.inSpeech = true;
      resetIdleReminder();
    };
    rec.onspeechend = () => {
      if (state.liveRecognition !== rec) return;
      silence.inSpeech = false;
      resumeIdleReminder();
    };
    rec.onresult = (event) => {
      if (state.liveRecognition !== rec) return;
      // Results include earlier final segments. Route the complete utterance only
      // once every segment is final, including any qualifier after a command.
      const results = Array.from(event.results);
      const question = results.map(result => result[0].transcript.trim()).join(" ").trim();
      if (!question) return;
      resetIdleReminder();
      resumeIdleReminder();
      $("liveQuestionText").textContent = question;
      if (!results.every(result => result.isFinal)) return;
      state.liveRecognitionRetries = 0;
      stopLiveRecognition();
      const action = matchLiveCommand(question);
      if (action) void runLiveCommand(action);
      else void askLiveQuestion(question);
    };
    function resumeAfterEnd() {
      // A quiet, established session can expire normally. Rapid empty starts
      // share the failure budget with network errors, even when onstart fired.
      if (listeningFrom === null || performance.now() - listeningFrom < 5000) {
        retryLiveRecognition();
      } else {
        stopLiveRecognition();
        scheduleListening();
      }
    }
    rec.onerror = ({ error }) => {
      if (state.liveRecognition !== rec) return;
      if (error === "network" || error === "aborted") {
        retryLiveRecognition();
      } else if (error === "no-speech") {
        resumeAfterEnd();
      } else {
        releaseLiveMic();
        const denied = error === "not-allowed" || error === "service-not-allowed";
        liveFault("mic", true);
        setLiveStatus(t(denied ? "liveMicDenied" : "voiceError"));
      }
    };
    rec.onend = () => {
      if (state.liveRecognition === rec) resumeAfterEnd();
    };
    // Some providers never deliver start or end after losing the connection.
    state.liveRecognitionStartTimer = setTimeout(() => {
      if (state.liveRecognition === rec) retryLiveRecognition();
    }, 12000);
    try {
      rec.start();
    } catch (error) {
      if (state.liveRecognition !== rec) return;
      if (error.name === "NetworkError" || error.name === "InvalidStateError") {
        retryLiveRecognition();
      } else {
        releaseLiveMic();
        const denied = error.name === "NotAllowedError" || error.name === "SecurityError";
        liveFault("mic", true);
        setLiveStatus(t(denied ? "liveMicDenied" : "voiceError"));
      }
    }
  }
  const liveCommands = {
    cameraOn: /^(?:(?:(?:ممكن |تقدر(?:ين)? |ابيك |ابي منك )?)(?:شغل|شغلي|افتح|افتحي|تشغيل) (?:لي )?(?:ال)?(?:كام(?:ير[اه]|ر[اه])?|كميرا)|(?:turn on|switch on|open|enable|start) (?:the |my )?(?:camera|video)|(?:(?:turn|switch) )?(?:the |my )?camera on)$/,
    cameraOff: /^(?:(?:(?:ممكن |تقدر(?:ين)? |ابيك |ابي منك )?)(?:طف|طفي|تطفي|اطف|اطفي|اطفئ|اطفئي|وقف|وقفي|توقف|توقفي|اوقف|اوقفي|ايقاف|قفل|قفلي|اقفل|اقفلي|سكر|سكري) (?:لي )?(?:ال)?(?:كام(?:ير[اه]|ر[اه])?|كميرا)|(?:turn off|switch off|close|disable|stop) (?:the |my )?(?:camera|video)|(?:(?:turn|switch) )?(?:the |my )?camera off)$/,
    cameraFlip: /^(?:(?:(?:ممكن |تقدر(?:ين)? |ابيك |ابي منك )?)(?:بدل|بدلي|تبديل|قلب|اقلب|اقلبي|حول|حولي|غير|غيري) (?:لي )?(?:ال)?(?:كام(?:ير[اه]|ر[اه])?|كميرا)|(?:flip|switch|swap) (?:the |my )?cameras?)$/,
    endCall: /^(?:(?:ممكن |تقدر(?:ين)? |ابيك |ابي منك |ابي |ابغى |ودي )?(?:(?:طيب )?خلاص |يلا |بس )?(?:انه|انهي|انهاء|انهيها|سكر|سكري|قفل|قفلي|اقفل|اقفلي|اقطع|اقطعي|وقف|وقفي|اوقف|اوقفي) (?:لي )?(?:المكالمه|الاتصال|الخط)|(?:(?:طيب )?خلاص |يلا |بس )?(?:انهي|انه|انهاء|سكر|سكري|قفل|قفلي|اقفل|اقفلي)(?: (?:المكالمه|الاتصال|الخط))?|(?:end|finish|close|stop) (?:the |this )?call|hang up|end call)$/u,
    muteMic: /^(?:(?:ممكن |تقدر(?:ين)? |ابيك |ابي منك )?اكتم (?:الميكروفون|المايك)|(?:could you |can you )?mute (?:the |my )?(?:microphone|mic))$/,
  };
  function matchLiveCommand(text) {
    const phrase = text.normalize("NFKC").toLowerCase()
      .replace(/[\u064b-\u065f\u0670ـ]/gu, "").replace(/[أإآٱ]/gu, "ا").replace(/ة/gu, "ه")
      .replace(/[،,.!؟?]/gu, " ").trim().replace(/\s+/gu, " ")
      .replace(/^(?:(?:يا بصير|بصير|لو سمحتي?|من فضلك|تكفى|تكفين|please|(?:hey )?(?:basir|baseer)) )+/u, "")
      .replace(/^(?:could you |can you |please )/u, "")
      .replace(/ (?:لو سمحتي?|من فضلك|تكفى|تكفين|please)$/u, "");
    // Questions, negations, and mixed utterances remain conversational.
    if (/^(?:كيف|وش|ايش|هل|متى|وين|ليش|لماذا|وشلون|شلون|كم|من|ماذا|ما معنى)(?:\s|$)/u.test(phrase) ||
        /^(?:how|what|why|when|where|who|which|is|are|do|does|did|don't|do not|not|never)\b/u.test(phrase) ||
        /^(?:لا(?:\s|$)|لات|ما ت|لا تق|لا تطف|لا تشغل|لا تنهي)/u.test(phrase) ||
        /\b(?:is that|does the|what|how|why|when|where)\b/u.test(phrase) ||
        /(?:وش معنى|وش قدامي|صف لي|هل هذا|كيف اسوي|كيف اطفي)/u.test(phrase)) return;
    return Object.keys(liveCommands).find(action => liveCommands[action].test(phrase));
  }
  async function confirmLiveAction(message) {
    $("liveCommandNotice").textContent = message;
    await speakInCall(message, prefs.language, true);
    scheduleListening();
  }
  async function runLiveCommand(action) {
    if (action === "endCall") return endLiveCall();
    if (action === "muteMic") {
      releaseLiveMic();
      return confirmLiveAction(t("liveMicPaused"));
    }
    return changeLiveCamera(action, true);
  }
  async function changeLiveCamera(action, voice = false) {
    if (!state.liveActive) return;
    const on = state.liveCameraEnabled;
    let message;
    if (action === "cameraOff") {
      stopLiveCamera();
      message = t("liveCameraOff");
    } else if (action === "cameraOn" && on) {
      message = t("liveCameraOn");
    } else if (action === "cameraFlip" && !on) {
      message = t("liveCameraOff");
    } else {
      stopLiveRecognition();
      const before = state.liveStream?.getVideoTracks()[0]?.getSettings();
      const next = state.liveFacing === "environment" ? "user" : "environment";
      const opening = openLiveCamera(action === "cameraFlip" ? next : state.liveFacing, before);
      const token = state.liveCameraToken;
      const ready = await opening;
      if (!state.liveActive || token !== state.liveCameraToken) return;
      if (!ready) message = $("liveCallStatus").textContent;
      else if (action === "cameraOn") message = t("liveCameraOn");
      else {
        const after = state.liveStream.getVideoTracks()[0].getSettings();
        const switched = (before?.deviceId && after.deviceId && before.deviceId !== after.deviceId) ||
          (before?.facingMode && after.facingMode && before.facingMode !== after.facingMode);
        message = t(switched ? "liveCameraSwitched" : "liveSwitchUnconfirmed");
      }
    }
    if (voice) await confirmLiveAction(message);
    else {
      setLiveStatus(message);
      scheduleListening();
    }
  }
  function scheduleListening(delay = 450) {
    if (!canListenInCall() || state.liveRecognition || state.liveRestartTimer) return;
    const timer = setTimeout(() => {
      if (state.liveRestartTimer !== timer) return;
      state.liveRestartTimer = 0;
      startLiveRecognition();
    }, delay);
    state.liveRestartTimer = timer;
  }
  function interruptLiveSpeech() {
    if (!state.livePlayback) return;
    state.liveVoiceEpoch++;
    state.livePlayback = 0;
    speech.stop();
    $("liveInterrupt").hidden = true;
    setLiveStatus(t("liveReady"));
    scheduleListening();
  }
  async function speakInCall(text, language, guidance = false) {
    if (prefs.screenReader || (guidance && !prefs.guidance)) return;
    stopLiveRecognition();
    const epoch = ++state.liveVoiceEpoch;
    state.livePlayback = epoch;
    $("liveInterrupt").hidden = false;
    try { await speech.speak(text, { manual: true, language }); }
    finally {
      if (state.livePlayback === epoch) {
        state.livePlayback = 0;
        $("liveInterrupt").hidden = true;
        if (state.liveActive) scheduleListening();
      }
    }
  }
  function appendLiveTurn(item) {
    state.liveTurns.push(item);
    if (state.liveTurns.length > 30) state.liveTurns.shift();
    const row = document.createElement("li");
    for (const value of [item.question, item.answer]) {
      const paragraph = document.createElement("p");
      paragraph.dir = "auto";
      paragraph.textContent = value;
      row.append(paragraph);
    }
    const time = document.createElement("small");
    time.textContent = t("liveLatency") + " · " + (item.elapsed / 1000).toLocaleString(prefs.language, {maximumFractionDigits: 1}) + " " + t("liveSeconds");
    row.append(time);
    $("liveTurns").append(row);
    if ($("liveTurns").children.length > 30) $("liveTurns").firstElementChild.remove();
  }
  function captureLiveFrame() {
    const video = $("liveVideo");
    if (!state.liveCameraEnabled || !video.videoWidth || !video.videoHeight)
      return Promise.reject(new Error("liveCameraOff"));
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return Promise.reject(new Error("invalid_image"));
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("invalid_image")), "image/jpeg", 0.84);
    });
  }
  async function askLiveQuestion(question) {
    if (!state.liveActive || state.liveBusy) return;
    // A submitted question is user activity; start a fresh idle window after
    // processing and spoken playback finish, including typed questions.
    resetIdleReminder();
    if (!state.liveCameraEnabled) {
      await confirmLiveAction(t("liveNoCameraFrame"));
      return;
    }
    if (state.livePlayback) interruptLiveSpeech();
    liveFault("question", false);
    const started = performance.now();
    state.liveBusy = true;
    updateLiveControls();
    $("liveQuestionText").textContent = question;
    stopLiveRecognition();
    speech.stop();
    const controller = new AbortController();
    state.liveRequest = controller;
    const timer = setTimeout(() => controller.abort("timeout"), 180000);
    setState("processing");
    setLiveStatus(t("liveProcessing"));
    try {
      const language = prefs.language;
      if (state.health?.model_loaded && state.health.languages &&
          !state.health.languages.includes(language)) {
        throw new Error("arabicUnavailable");
      }
      const blob = await captureLiveFrame();
      if (!state.liveActive || controller.signal.aborted) return;
      const payload = new FormData();
      payload.append("image", new File([blob], "basir-live-frame.jpg", { type: "image/jpeg" }));
      payload.append("question", question.slice(0, 1000));
      payload.append("language", language);
      payload.append("mode", "live");
      payload.append("context", JSON.stringify(state.liveTurns.slice(-3).map(turn => ({
        question: turn.question.slice(0, 900), answer: turn.answer.slice(0, 900)
      }))));
      const response = await fetch("/ask", {
        method: "POST",
        body: payload,
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = data.code || data.detail?.code;
        throw new Error(errorKeys[code] || (response.status === 503 ? "modelNotReady" :
          response.status === 429 ? "rateLimited" : "requestFailed"));
      }
      if (typeof data.answer !== "string" || !data.answer.trim())
        throw new Error("invalidResponse");
      if (!state.liveActive || controller.signal.aborted) return;
      const answerLanguage = data.answer_language ||
        (/[\u0600-\u06ff]/.test(data.answer) ? "ar" : "en");
      const item = {
        question,
        answer: data.answer.trim(),
        language: answerLanguage,
        imageName: t("liveSource"),
        time: Date.now(),
        model: data.model || "",
      };
      item.elapsed = performance.now() - started;
      appendLiveTurn(item);
      state.answer = item;
      state.history.push(item);
      $("liveAnswerText").textContent = item.answer;
      $("liveAnswerText").lang = answerLanguage;
      $("liveAnswerText").dir = answerLanguage === "ar" ? "rtl" : "ltr";
      $("answer").textContent = item.answer;
      $("answer").lang = answerLanguage;
      $("answer").dir = answerLanguage === "ar" ? "rtl" : "ltr";
      $("answer").hidden = false;
      $("answerEmpty").hidden = true;
      $("answerActions").hidden = false;
      $("answerMeta").textContent = new Intl.DateTimeFormat(prefs.language, {
        hour: "2-digit", minute: "2-digit",
      }).format(item.time);
      renderHistory();
      setState("success");
      setLiveStatus(t("liveReady"));
      if (prefs.screenReader) $("liveCallStatus").textContent = item.answer;
      state.liveBusy = false;
      updateLiveControls();
      await speakInCall(item.answer, answerLanguage);
    } catch (error) {
      if (!state.liveActive || state.liveRequest !== controller) return;
      liveFault("question", true);
      if (controller.signal.reason === "timeout") { setLiveStatus(t("timeout")); return; }
      const key = error.message === "liveCameraOff" ? "liveNoCameraFrame" :
        window.BASIR_I18N.en[error.message] ? error.message : "liveQuestionError";
      setLiveStatus(t(key));
      await speakInCall(t(key), prefs.language, true);
    } finally {
      clearTimeout(timer);
      if (state.liveRequest !== controller) return;
      state.liveRequest = null;
      state.liveBusy = false;
      if (state.liveActive) {
        updateLiveControls();
        setState("idle");
        scheduleListening();
      }
    }
  }
  async function startLiveCall() {
    if (state.liveActive) return;
    if (!navigator.mediaDevices?.getUserMedia || !isSecureContext) {
      notify("cameraUnavailable", { error: true });
      return;
    }
    if (state.request) invalidateRequest();
    speech.stop();
    stopRecognition();
    stopCamera();
    liveFaults.clear();
    setState("idle");
    state.liveActive = true;
    state.liveStarted++;
    state.liveTurns = [];
    $("liveCommandNotice").textContent = "";
    $("liveTurns").replaceChildren();
    $("liveHistory").open = false;
    const call = state.liveStarted;
    state.liveMicEnabled = false;
    state.liveCameraEnabled = false;
    state.liveFacing = "environment";
    $("liveQuestion").value = "";
    $("liveQuestionText").textContent = t("liveWaitingQuestion");
    $("liveAnswerText").textContent = t("liveWaitingAnswer");
    $("liveVisionDialog").showModal();
    updateLiveControls();
    const guide = speakInCall(t("liveStartGuide"), prefs.language, true);
    await Promise.all([acquireLiveMic(), guide]);
    if (state.liveActive && state.liveStarted === call) scheduleListening();
  }
  function endLiveCall(restoreFocus = true) {
    if (!state.liveActive && !$("liveVisionDialog").open) return;
    state.liveActive = false;
    liveFaults.clear();
    state.livePlayback = 0;
    state.liveVoiceEpoch++;
    state.liveTurns = [];
    $("liveTurns").replaceChildren();
    $("liveInterrupt").hidden = true;
    state.liveMicEnabled = false;
    state.liveBusy = false;
    clearTimeout(state.liveRestartTimer);
    state.liveRestartTimer = 0;
    stopLiveRecognition();
    resetIdleReminder();
    state.liveRequest?.abort("cancelled");
    state.liveRequest = null;
    stopLiveCamera();
    releaseLiveMic();
    speech.stop();
    if ($("liveVisionDialog").open) $("liveVisionDialog").close();
    setState("idle");
    if (restoreFocus) {
      $("startLiveVision").focus();
      notify("liveEndGuide", { speak: false });
      if (!prefs.screenReader) void speech.speak(t("liveEndGuide"));
    }
  }
  $("liveAskForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("liveQuestion");
    const question = input.value.trim();
    if (!question) { input.focus(); setLiveStatus(t("emptyQuestion")); return; }
    if (state.liveBusy || !state.liveCameraEnabled) return;
    input.value = "";
    void askLiveQuestion(question);
  });
  $("startLiveVision").addEventListener("click", startLiveCall);
  $("liveCameraToggle").addEventListener("click", () =>
    changeLiveCamera(state.liveCameraEnabled ? "cameraOff" : "cameraOn"));
  $("liveFlipCamera").addEventListener("click", () => changeLiveCamera("cameraFlip"));
  $("liveMicToggle").addEventListener("click", () => {
    if (!state.liveActive) return;
    if (state.liveMicEnabled) {
      releaseLiveMic();
      setLiveStatus(t("liveMicPaused"));
    } else void acquireLiveMic();
  });
  $("liveInterrupt").addEventListener("click", () => {
    const turnMicOn = state.liveActive && state.livePlayback && !state.liveMicEnabled;
    interruptLiveSpeech();
    if (turnMicOn) void acquireLiveMic(); // Explicit “Interrupt and speak” action.
  });
  $("liveEndCall").addEventListener("click", () => endLiveCall());
  $("liveVisionDialog").addEventListener("cancel", (event) => {
    event.preventDefault();
    endLiveCall();
  });
  $("liveVisionDialog").addEventListener("close", () => {
    if (state.liveActive && !$("liveVisionDialog").open) endLiveCall(false);
  });

  $("vqaForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.request) return;
    if (!state.image) {
      notify("noImage", { error: true });
      $("uploadButton").focus();
      return;
    }
    const question = $("question").value.trim();
    if (!question) {
      notify("emptyQuestion", { error: true });
      $("question").focus();
      return;
    }
    if (question.length > 1000) {
      notify("questionTooLong", { error: true });
      return;
    }
    speech.stop();
    stopRecognition();
    const language = /[\u0600-\u06ff]/.test(question) ? "ar" : "en";
    if (
      state.health?.model_loaded &&
      state.health.languages &&
      !state.health.languages.includes(language)
    ) {
      notify("arabicUnavailable", { error: true });
      return;
    }
    clearAnswer();
    const requestId = ++state.requestId,
      revision = state.imageRevision;
    const controller = new AbortController();
    state.request = controller;
    $("askButton").disabled = true;
    $("vqaForm").setAttribute("aria-busy", "true");
    setState("processing");
    notify("processingMessage");
    const payload = new FormData();
    payload.append("image", state.image);
    payload.append("question", question);
    payload.append("language", language);
    const imageName = state.image.name;
    const timer = setTimeout(() => controller.abort("timeout"), 180000);
    try {
      const response = await fetch("/ask", {
        method: "POST",
        body: payload,
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(
          errorKeys[data.code || data.detail?.code] ||
            (response.status === 503
              ? "modelNotReady"
              : response.status === 429
                ? "rateLimited"
                : "requestFailed"),
        );
        throw error;
      }
      if (typeof data.answer !== "string" || !data.answer.trim())
        throw new Error("invalidResponse");
      if (requestId !== state.requestId || revision !== state.imageRevision)
        return;
      const answerLanguage =
        data.answer_language ||
        (/[\u0600-\u06ff]/.test(data.answer) ? "ar" : "en");
      const item = {
        question,
        answer: data.answer.trim(),
        language: answerLanguage,
        imageName,
        time: Date.now(),
        model: data.model || "",
      };
      state.answer = item;
      state.history.push(item);
      $("answer").textContent = item.answer;
      $("answer").lang = answerLanguage;
      $("answer").dir = answerLanguage === "ar" ? "rtl" : "ltr";
      $("answer").hidden = false;
      $("answerEmpty").hidden = true;
      $("answerActions").hidden = false;
      $("answerMeta").textContent = new Intl.DateTimeFormat(prefs.language, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(item.time);
      $("statusBox").hidden = true;
      state.statusKey = null;
      speech.stop();
      setState("success");
      renderHistory();
      if (prefs.autoRead && !prefs.screenReader)
        void speech.speak(item.answer, {
          kind: "answer",
          language: answerLanguage,
        });
      else announce(t("answerReady") + " " + item.answer);
      void checkHealth();
    } catch (error) {
      if (requestId !== state.requestId) return;
      speech.stop();
      const key = controller.signal.aborted
        ? "timeout"
        : window.BASIR_I18N.en[error.message]
          ? error.message
          : "backendUnavailable";
      notify(key, { error: true });
    } finally {
      clearTimeout(timer);
      if (requestId === state.requestId) {
        state.request = null;
        $("askButton").disabled = false;
        $("vqaForm").removeAttribute("aria-busy");
      }
    }
  });
  $("question").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("vqaForm").requestSubmit();
    }
  });
  document.querySelectorAll("[data-question]").forEach((button) =>
    button.addEventListener("click", () => {
      $("question").value = t(button.dataset.question);
      $("question").focus();
    }),
  );
  $("readAnswerBtn").addEventListener("click", () => {
    stopRecognition();
    if (state.answer)
      speech.speak(state.answer.answer, {
        manual: true,
        language: state.answer.language,
      });
  });
  $("anotherQuestionBtn").addEventListener("click", () => {
    speech.stop();
    $("question").value = "";
    $("question").focus();
    notify("newQuestion");
    setState("idle");
  });
  function renderHistory() {
    $("historyCount").textContent = String(state.history.length);
    $("historyEmpty").hidden = state.history.length > 0;
    $("historyList").replaceChildren();
    for (const item of [...state.history].reverse()) {
      const li = document.createElement("li");
      const meta = document.createElement("p");
      meta.className = "history-meta";
      meta.dir = "auto";
      meta.textContent =
        item.imageName +
        " · " +
        new Intl.DateTimeFormat(prefs.language, {
          hour: "2-digit",
          minute: "2-digit",
        }).format(item.time);
      const q = document.createElement("p");
      q.className = "history-question";
      q.dir = "auto";
      q.textContent = item.question;
      const a = document.createElement("p");
      a.lang = item.language;
      a.dir = item.language === "ar" ? "rtl" : "ltr";
      a.textContent = item.answer;
      const read = document.createElement("button");
      read.className = "text-button";
      read.textContent = t("readAnswer");
      read.addEventListener("click", () => {
        stopRecognition();
        speech.speak(item.answer, { manual: true, language: item.language });
      });
      li.append(meta, q, a, read);
      $("historyList").append(li);
    }
  }
  $("showHistory").addEventListener("click", () => {
    $("historySection").hidden = false;
    $("historyTitle").focus();
    $("historySection").scrollIntoView({
      block: "start",
      behavior: prefs.motion ? "instant" : "smooth",
    });
  });
  $("clearHistory").addEventListener("click", () => {
    speech.stop();
    state.history = [];
    renderHistory();
    notify("cleared");
  });
  function renderHealth() {
    const h = state.health;
    const ready = !!h?.model_loaded;
    const englishOnly =
      ready && h.languages?.length === 1 && h.languages[0] === "en";
    $("connectionStatus").textContent = t(
      ready ? (englishOnly ? "englishOnly" : "connected") : "offline",
    );
    $("connectionStatus").dataset.ready = String(ready);
  }
  async function checkHealth(manual = false) {
    clearTimeout(state.healthTimer);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("/health", {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) throw new Error("health");
      state.health = await response.json();
      if (manual) {
        if (state.health.model_loaded) {
          $("statusBox").hidden = true;
          state.statusKey = null;
          setState("idle");
          announce(t("connected"));
        } else notify("modelNotReady", { speak: false });
      }
    } catch {
      state.health = null;
      if (manual) notify("backendUnavailable", { error: true });
    } finally {
      clearTimeout(timer);
      renderHealth();
      if (state.health?.status === "loading")
        state.healthTimer = setTimeout(() => checkHealth(), 10000);
    }
  }
  $("retryHealth").addEventListener("click", () => checkHealth(true));
  window.addEventListener("pagehide", () => {
    endLiveCall(false);
    stopCamera();
    stopRecognition();
    speech.stop();
    invalidateRequest();
    clearTimeout(state.healthTimer);
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
  });
  document.addEventListener("visibilitychange", () => {
    updateOrbMotion($("voiceCard").dataset.state);
    if (document.hidden) {
      if ($("liveVisionDialog").open) endLiveCall(false);
      stopRecognition();
      speech.stop();
      if ($("cameraDialog").open) $("cameraDialog").close();
    }
  });
  applyPrefs();
  checkHealth();
  fetch("/config", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : {}))
    .then((config) => {
      speech.voiceAvailability = config.voices || {};
      updateVoiceProvider();
    })
    .catch(() => {});
  if (!prefs.onboarded) {
    showWelcome();
    if (!prefs.screenReader)
      speech.speak(t("welcomeSpeech")).then((ok) => {
        if (ok) $("welcomeAudioStatus").textContent = t("audioReady");
      });
  }
})();
