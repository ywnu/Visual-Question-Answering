"use strict";
// Meter the echo-cancelled capture without routing it to the speakers.
window.BasirMicMeter = function (stream, observe) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return () => {};
  let ctx, timer;
  try {
    ctx = new Audio();
    const source = ctx.createMediaStreamSource(stream);
    const analyzer = ctx.createAnalyser();
    analyzer.fftSize = 512;
    source.connect(analyzer);
    const samples = new Uint8Array(analyzer.fftSize);
    ctx.resume().catch(() => {});
    timer = setInterval(() => {
      if (document.hidden || ctx.state !== "running") return;
      analyzer.getByteTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += ((value - 128) / 128) ** 2;
      observe(Math.sqrt(sum / samples.length));
    }, 80);
  } catch { /* Recognition also works on devices without a meter. */ }
  return () => { clearInterval(timer); ctx?.close().catch(() => {}); };
};
