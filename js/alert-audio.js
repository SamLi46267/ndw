/* Opt-in alert chime (Web Audio) and localized Text-to-Speech accessibility helper. */
(function (root) {
  'use strict';

  const SOUND_KEY = 'ndw_alert_sound';
  const TTS_LOCALES = { zh: 'zh-CN', en: 'en-US', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', ja: 'ja-JP' };
  let activeButton = null;

  function soundEnabled() {
    try { return root.localStorage?.getItem(SOUND_KEY) === '1'; } catch (_) { return false; }
  }

  function setSoundEnabled(on) {
    try { root.localStorage?.setItem(SOUND_KEY, on ? '1' : '0'); } catch (_) { /* storage unavailable */ }
  }

  function playChime(rank = 1, force = false) {
    if (!force && !soundEnabled()) return false;
    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return false;
    let ctx;
    try {
      ctx = new AudioCtx();
      const now = ctx.currentTime;
      const urgent = Number(rank) >= 4;
      const notes = urgent ? [880, 660, 880] : [587.33];
      notes.forEach((freq, i) => {
        const start = now + i * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = urgent ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(urgent ? 0.11 : 0.08, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.16);
      });
      setTimeout(() => { try { ctx.close(); } catch (_) {} }, 900);
      return true;
    } catch (_) {
      try { ctx?.close(); } catch (__) {}
      return false;
    }
  }

  function ttsSupported() {
    return typeof root.speechSynthesis !== 'undefined' && typeof root.SpeechSynthesisUtterance === 'function';
  }

  function stop() {
    if (activeButton) {
      const btn = activeButton;
      btn.removeAttribute('data-speaking');
      btn.setAttribute('aria-pressed', 'false');
      if (btn.dataset.idleLabel) btn.textContent = btn.dataset.idleLabel;
      activeButton = null;
    }
    try { if (ttsSupported()) root.speechSynthesis.cancel(); } catch (_) {}
  }

  function speak(text, lang = 'en', button = null) {
    if (!ttsSupported() || !text) return false;
    const wasSame = button && activeButton === button;
    stop();
    if (wasSame) return false;
    try {
      const utter = new root.SpeechSynthesisUtterance(String(text).slice(0, 1200));
      utter.lang = TTS_LOCALES[lang] || 'en-US';
      utter.rate = 0.98;
      if (button) {
        if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent || '';
        activeButton = button;
        button.setAttribute('data-speaking', 'true');
        button.setAttribute('aria-pressed', 'true');
      }
      utter.onend = utter.onerror = () => {
        if (activeButton === button) {
          button?.removeAttribute('data-speaking');
          button?.setAttribute('aria-pressed', 'false');
          if (button?.dataset.idleLabel) button.textContent = button.dataset.idleLabel;
          activeButton = null;
        }
      };
      root.speechSynthesis.speak(utter);
      return true;
    } catch (_) {
      stop();
      return false;
    }
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('hashchange', stop);
  }

  const api = { SOUND_KEY, soundEnabled, setSoundEnabled, playChime, ttsSupported, speak, stop };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDAlertAudio = api;
})(typeof window === 'object' ? window : globalThis);
