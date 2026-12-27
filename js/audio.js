window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Audio = (function () {
  let sfxEnabled = true;
  let bgmEnabled = true;
  let sfxMaster = 1.0; // 0..1 slider multiplier
  let bgmMaster = 1.0; // 0..1 slider multiplier
  let currentBgmKey = null;
  let bgmEl = null;
  let webCtx = null;

  function getWebCtx() {
    if (!webCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) webCtx = new AC();
    }
    if (webCtx && webCtx.state === "suspended") {
      webCtx.resume().catch(() => {});
    }
    return webCtx;
  }

  // Custom warm, non-piercing Web Audio synth for Beastkin Sniff (soft inhale + mellow wooden-marimba chime)
  function playSynthSniff() {
    if (!sfxEnabled || sfxMaster <= 0.001) return;
    const c = getWebCtx();
    if (!c) return;
    const now = c.currentTime;
    const scale = sfxMaster;

    // 1. Soft filtered breath / sniff air pulse
    const bufLen = Math.floor(c.sampleRate * 0.14);
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }
    const noise = c.createBufferSource();
    noise.buffer = buf;

    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(580, now);
    bp.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    bp.Q.value = 2.4;

    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.075 * scale, now + 0.045);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.135);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(c.destination);
    noise.start(now);
    noise.stop(now + 0.145);

    // 2. Warm low-passed two-note sensory discovery tone (G4 -> C5)
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1250;
    lp.connect(c.destination);

    const notes = [
      { freq: 392.0, start: 0.07, dur: 0.14, peak: 0.095 * scale },
      { freq: 523.25, start: 0.15, dur: 0.24, peak: 0.105 * scale }
    ];
    for (const n of notes) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      g.gain.setValueAtTime(0.001, now + n.start);
      g.gain.linearRampToValueAtTime(Math.max(0.002, n.peak), now + n.start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(g);
      g.connect(lp);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  }

  // SFX base volumes (already tuned -30% for balanced mix under BGM)
  const SFX_PATHS = {
    step:      { src: "assets/audio/step.mp3", vol: 0.315, maxMs: 240 },
    flag:      { src: "assets/audio/flag.mp3", vol: 0.35 },
    reveal:    { src: "assets/audio/reveal.mp3", vol: 0.385 },
    encounter: { src: "assets/audio/encounter.mp3", vol: 0.385 },
    slash:     { src: "assets/audio/slash.mp3", vol: 0.42 },
    hit:       { src: "assets/audio/hit.mp3", vol: 0.42 },
    block:     { src: "assets/audio/block.mp3", vol: 0.42 },
    fire:      { src: "assets/audio/fire.mp3", vol: 0.42 },
    heal:      { src: "assets/audio/heal.mp3", vol: 0.385 },
    chest:     { src: "assets/audio/chest.mp3", vol: 0.42 },
    item:      { src: "assets/audio/item.mp3", vol: 0.385 },
    qteOk:     { src: "assets/audio/qte_ok.mp3", vol: 0.406 },
    qteFail:   { src: "assets/audio/qte_fail.mp3", vol: 0.406 },
    dice:      { src: "assets/audio/dice.mp3", vol: 0.315 },
    stairs:    { src: "assets/audio/stairs.mp3", vol: 0.385 },
    victory:   { src: "assets/audio/victory.mp3", vol: 0.434 },
    defeat:    { src: "assets/audio/defeat.mp3", vol: 0.42 }
  };

  const BGM_PATHS = {
    explore: { src: "assets/audio/bgm_explore.mp3", vol: 0.24 },
    combat:  { src: "assets/audio/bgm_combat.mp3", vol: 0.26 }
  };

  const sfxCache = {};

  function clamp01(v) {
    return Math.max(0, Math.min(1, Number(v) || 0));
  }

  function applyBgmVolume() {
    if (!bgmEl || !currentBgmKey || !BGM_PATHS[currentBgmKey]) return;
    bgmEl.volume = clamp01(BGM_PATHS[currentBgmKey].vol * bgmMaster);
  }

  function playSfx(key) {
    if (!sfxEnabled || sfxMaster <= 0.001) return;
    const spec = SFX_PATHS[key];
    if (!spec) return;
    try {
      let base = sfxCache[key];
      if (!base) {
        base = new Audio(spec.src);
        base.preload = "auto";
        sfxCache[key] = base;
      }
      const inst = base.cloneNode(true);
      inst.volume = clamp01(spec.vol * sfxMaster);
      inst.play().catch(() => {});
      if (spec.maxMs) {
        setTimeout(() => {
          try {
            inst.pause();
            inst.currentTime = 0;
          } catch (_) {}
        }, spec.maxMs);
      }
    } catch (_) {}
  }

  function playBgm(key) {
    if (!BGM_PATHS[key]) return;
    if (currentBgmKey === key && bgmEl && !bgmEl.paused) return;
    currentBgmKey = key;

    if (bgmEl) {
      try {
        bgmEl.pause();
      } catch (_) {}
      bgmEl = null;
    }

    if (!bgmEnabled) return;

    try {
      const spec = BGM_PATHS[key];
      const el = new Audio(spec.src);
      el.loop = true;
      el.volume = clamp01(spec.vol * bgmMaster);
      bgmEl = el;
      el.play().catch(() => {});
    } catch (_) {}
  }

  function stopBgm() {
    if (bgmEl) {
      try {
        bgmEl.pause();
        bgmEl.currentTime = 0;
      } catch (_) {}
      bgmEl = null;
    }
    currentBgmKey = null;
  }

  return {
    isEnabled() { return sfxEnabled; },
    isBgmEnabled() { return bgmEnabled; },
    getSfxVolume() { return sfxMaster; },
    getBgmVolume() { return bgmMaster; },
    setSfxEnabled(on) {
      sfxEnabled = !!on;
      return sfxEnabled;
    },
    setBgmEnabled(on) {
      bgmEnabled = !!on;
      if (!bgmEnabled) {
        if (bgmEl) {
          try { bgmEl.pause(); } catch (_) {}
        }
      } else {
        const target = currentBgmKey || "explore";
        currentBgmKey = null;
        playBgm(target);
      }
      return bgmEnabled;
    },
    setSfxVolume(val) {
      sfxMaster = clamp01(val);
      return sfxMaster;
    },
    setBgmVolume(val) {
      bgmMaster = clamp01(val);
      applyBgmVolume();
      return bgmMaster;
    },
    toggle() { return this.setSfxEnabled(!sfxEnabled); },
    toggleBgm() { return this.setBgmEnabled(!bgmEnabled); },
    setBgm(key) { playBgm(key); },
    stopBgm,
    step()       { playSfx("step"); },
    flag()       { playSfx("flag"); },
    reveal()     { playSfx("reveal"); },
    sniff()      { playSynthSniff(); },
    encounter()  { playSfx("encounter"); },
    slash()      { playSfx("slash"); },
    hit()        { playSfx("hit"); },
    block()      { playSfx("block"); },
    fire()       { playSfx("fire"); },
    heal()       { playSfx("heal"); },
    chest()      { playSfx("chest"); },
    item()       { playSfx("item"); },
    qteSuccess() { playSfx("qteOk"); },
    qteFail()    { playSfx("qteFail"); },
    dice()       { playSfx("dice"); },
    stairs()     { playSfx("stairs"); },
    victory()    { stopBgm(); playSfx("victory"); },
    defeat()     { stopBgm(); playSfx("defeat"); }
  };
})();
