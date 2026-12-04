"use strict";
// Keys and provider voice IDs never belong in the browser. Only /tts knows them.
window.BasirSpeech = class {
  constructor({ getPrefs, onState, onNotice, onLevel }) {
    Object.assign(this, { getPrefs, onState, onNotice, onLevel });
    this.token = 0;
    this.voices = [];
    this.voiceAvailability = {};
    this.audio = null;
    this.controller = null;
    this.ctx = null;
    this.frame = 0;
    this.utterance = null;
    this.resolveSpeech = null;
    this.watchdog = 0;
    this.refreshVoices = () => {
      this.voices = window.speechSynthesis?.getVoices() || [];
    };
    this.refreshVoices();
    window.speechSynthesis?.addEventListener(
      "voiceschanged",
      this.refreshVoices,
    );
  }
  stop(announce = false) {
    this.token++;
    clearTimeout(this.watchdog);
    this.controller?.abort();
    this.controller = null;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.audio = null;
    }
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    window.speechSynthesis?.cancel();
    this.utterance = null;
    cancelAnimationFrame(this.frame);
    this.disconnectAnalyzer?.();
    this.disconnectAnalyzer = null;
    this.onLevel(0);
    this.resolveSpeech?.(false);
    this.resolveSpeech = null;
    this.onState(false);
    if (announce) this.onNotice("audioStopped");
  }
  async speak(text, { manual = false, kind = "guidance", language } = {}) {
    const prefs = this.getPrefs();
    if (
      !text ||
      (!manual &&
        (prefs.screenReader ||
          !(kind === "answer" ? prefs.autoRead : prefs.guidance)))
    )
      return false;
    this.stop();
    const token = this.token;
    const lang = language || prefs.language;
    const spoken = text.replace(
      /\bBasir\b/gi,
      lang === "ar" ? "بَصِير" : "Baseer",
    );
    const key = lang + "_" + prefs.voice;
    if (this.voiceAvailability[key]) {
      try {
        this.controller = new AbortController();
        this.watchdog = setTimeout(() => this.controller?.abort(), 20000);
        const response = await fetch("/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: spoken,
            language: lang,
            voice: prefs.voice,
            speed: prefs.speed,
          }),
          signal: this.controller.signal,
        });
        if (!response.ok) throw new Error("tts");
        const blob = await response.blob();
        if (token !== this.token) return false;
        clearTimeout(this.watchdog);
        this.objectUrl = URL.createObjectURL(blob);
        this.audio = new Audio(this.objectUrl);
        const audio = this.audio;
        const done = new Promise((resolve) => {
          this.resolveSpeech = resolve;
          const setPlaying = (playing) => {
            if (token !== this.token) return;
            this.onState(playing);
            if (!playing) this.onLevel(0);
          };
          audio.onplaying = () => setPlaying(true);
          audio.onwaiting = audio.onpause = () => setPlaying(false);
          audio.onended = () => { setPlaying(false); resolve(true); };
          audio.onerror = () => { setPlaying(false); resolve(false); };
        });
        await audio.play();
        if (token !== this.token) return false;
        this.analyze(audio);
        const completed = await done;
        if (token !== this.token) return false;
        if (!completed) throw new Error("audio-playback");
        return true;
      } catch (error) {
        if (token !== this.token) return false;
        clearTimeout(this.watchdog);
        if (error.name === "NotAllowedError") {
          this.onNotice("audioBlocked");
          return false;
        }
        this.onNotice("voiceFallback");
      } finally {
        if (token === this.token) {
          this.onState(false);
          this.onLevel(0);
          cancelAnimationFrame(this.frame);
          this.disconnectAnalyzer?.();
          this.disconnectAnalyzer = null;
          if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
          this.objectUrl = this.audio = this.controller = this.resolveSpeech = null;
        }
      }
    }
    return this.browserSpeak(spoken, lang, prefs, token);
  }
  browserSpeak(text, lang, prefs, token) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      this.onNotice("audioUnavailable");
      return Promise.resolve(false);
    }
    this.refreshVoices();
    const available = this.voices.filter((v) =>
      v.lang.toLowerCase().startsWith(lang),
    );
    if (!available.length) {
      this.onNotice("audioUnavailable");
      return Promise.resolve(false);
    } // Gender is not part of the Web Speech API. Prefer recognizable voice names, otherwise use the language default.
    const preferred =
      prefs.voice === "female"
        ? /female|zira|sara|aria|jenny|salma|hazel|samantha|hoda/i
        : /\bmale\b|david|guy|george|naayf|hamed|daniel|majed/i;
    const voice =
      available.find((v) => preferred.test(v.name)) ||
      available.find((v) => v.default) ||
      available[0];
    const utterance = new SpeechSynthesisUtterance(text);
    this.utterance = utterance;
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.rate = prefs.speed;
    return new Promise((resolve) => {
      this.resolveSpeech = resolve;
      let started = false;
      this.watchdog = setTimeout(() => {
        if (!started && token === this.token) {
          this.stop();
          this.onNotice("audioBlocked");
          resolve(false);
        }
      }, 2500);
      utterance.onstart = () => {
        if (token !== this.token) return;
        started = true;
        clearTimeout(this.watchdog);
        this.onState(true);
        this.onLevel(0.35);
      };
      utterance.onboundary = () => {
        if (token === this.token) this.onLevel(0.45);
      };
      utterance.onpause = () => { if (token === this.token) this.onState(false); };
      utterance.onresume = () => { if (token === this.token) this.onState(true); };
      utterance.onend = () => {
        if (token === this.token) {
          clearTimeout(this.watchdog);
          this.onState(false);
          this.onLevel(0);
        }
        resolve(true);
      };
      utterance.onerror = (e) => {
        if (token === this.token) {
          clearTimeout(this.watchdog);
          this.onState(false);
          this.onLevel(0);
          if (e.error !== "canceled" && e.error !== "interrupted")
            this.onNotice(
              e.error === "not-allowed" ? "audioBlocked" : "audioUnavailable",
            );
        }
        resolve(false);
      };
      window.speechSynthesis.speak(utterance);
    });
  }
  analyze(audio) {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      this.ctx.resume().catch(() => {});
      const src = this.ctx.createMediaElementSource(audio);
      const analyzer = this.ctx.createAnalyser();
      analyzer.fftSize = 512;
      src.connect(analyzer);
      analyzer.connect(this.ctx.destination);
      this.disconnectAnalyzer = () => { src.disconnect(); analyzer.disconnect(); };
      const samples = new Float32Array(analyzer.fftSize);
      const draw = () => {
        if (audio.paused || audio.ended) return;
        analyzer.getFloatTimeDomainData(samples);
        let energy = 0;
        for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];
        const rms = Math.sqrt(energy / samples.length);
        this.onLevel(Math.min(1, rms * 5.5));
        this.frame = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      this.onLevel(0.35);
    }
  }
};
