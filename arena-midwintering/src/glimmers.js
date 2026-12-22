// glimmers.js: the live canvas for arena-midwintering (Phase 3). DOM and canvas only; the motion is in drift.js.
//
//   createGlimmers({ colours, seed, blockUrl, label, paused, onFullscreen }) → player
//   player: { element, play(), pause(), setPlaying(on), isPlaying(), setSeed(n), toggleFullscreen(), destroy() }
//
// Quiet by design: one requestAnimationFrame loop that stops when the page is hidden or paused, and one
// debounce timer that is replaced, never stacked. Drift time is accumulated, so resuming carries on from where
// it stopped with no jump. Plan: arena-midwintering-build-plan.md §6.
import { paintBackdrop } from './backdrop.js';
import { driftField, starAt, entranceAlpha, DRIFT } from './drift.js';
import { ASTERISK_PATH_D, drawChrome } from '../../shared/colour/stars.js';

// entrance: { spread, fade } in seconds, to have the stars arrive softly on screen (files are never affected).
// staged: start with the background and the stars both held back, until revealBackdrop(seconds) and startStars() are called.
// credit: 'always', or 'fullscreen' when the page shows its own credit link and the canvas needn't.
export function createGlimmers({ colours, seed, blockUrl, label, paused = false, onFullscreen, chrome = true, entrance = null, credit = 'always', backdrop = 'plain', staged = false }) {
  const frame = document.createElement('div');
  frame.className = 'glimmers-frame';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  const exitButton = document.createElement('button');
  exitButton.type = 'button';
  exitButton.className = 'atk-btn atk-btn--secondary atk-btn--sm glimmers-exit';
  exitButton.textContent = 'Exit full screen';
  frame.append(canvas, exitButton);

  const ctx = canvas.getContext('2d');
  const star = new Path2D(ASTERISK_PATH_D);
  const shownUrl = (blockUrl || '').replace(/^https?:\/\/(www\.)?/, '');

  let width = 0, height = 0, dpr = 1;
  let stars = [];
  let currentSeed = seed;
  let theme = { bg: '#ffffff', ink: '#000000' };
  let playing = !paused;
  let t = 0;                 // drift time in seconds, always within [0, T)
  let last = 0;              // timestamp of the previous frame
  let raf = 0;
  let rebuildTimer = 0;
  let font;                  // the UI font, for the credit drawn on the canvas
  let arrived = 0;           // seconds of the entrance so far
  let entering = !!entrance && !paused;
  const hold = staged && !paused;   // held back until asked
  let starsOn = !hold;              // the entrance clock runs once this is true
  let backdropAlpha = hold ? 0 : 1; // how much of the background shows
  let backdropFade = 0;             // seconds the background takes to come up, once asked
  let glowClock = 0, glowCycle = 16;  // seconds, for the drifting background
  let kind = backdrop, image = null, look = {};   // the background, screen only

  function readTheme() {
    const css = getComputedStyle(document.documentElement);
    theme = {
      bg:  css.getPropertyValue('--surface-page').trim() || '#ffffff',
      ink: css.getPropertyValue('--text-primary').trim() || '#000000',
    };
    const num = (name, fallback) => parseFloat(css.getPropertyValue(name)) || fallback;
    look = { bg: theme.bg, tone: num('--mw-backdrop-tone', 0.55), glow: num('--mw-backdrop-glow', 0.22), blurPixels: num('--mw-backdrop-blur-pixels', 16) };
    glowCycle = num('--mw-glow-cycle', 16);
    font = `400 28px ${css.getPropertyValue('--font-sans').trim() || 'Arial, sans-serif'}`;
    draw();
  }

  function rebuild() {
    rebuildTimer = 0;
    stars = driftField({ colours, seed: currentSeed, width, height });
    draw();
  }

  // Paints one frame (background, stars, then logo and URL) at time tt onto any 2D context, w by h in CSS-style units.
  // The live canvas and the PNG export both use it, so they cannot drift apart.
  function paint(g, w, hh, list, tt, { fading = false, marked = true, scenery = false } = {}) {
    g.fillStyle = theme.bg;
    g.fillRect(0, 0, w, hh);
    if (scenery) {
      g.save();
      g.globalAlpha = backdropAlpha;
      paintBackdrop(g, { kind, image, colours, seed: currentSeed, width: w, height: hh, look: { ...look, turn: glowClock / glowCycle } });
      g.restore();
    }
    const opts = { width: w, height: hh, T: DRIFT.T };
    for (const [i, s] of list.entries()) {
      const p = starAt(s, tt, opts);
      g.save();
      if (fading) g.globalAlpha = entranceAlpha(i, list.length, arrived, entrance);
      g.translate(p.x, p.y);
      g.rotate(p.rotation);
      g.scale(s.h / 8, s.h / 8);
      g.translate(-3.5, -4);
      g.fillStyle = s.hex;
      g.fill(star);
      g.restore();
    }
    // Chrome is laid out on palette's 1200 px square, scaled to the short side and kept bottom left.
    if (!chrome || !marked) return;
    const side = Math.min(w, hh);
    g.save();
    g.translate(0, hh - side);
    g.scale(side / 1200, side / 1200);
    drawChrome(g, shownUrl, 100, 1110, 65, 40, theme.ink, theme.ink, font);
    g.restore();
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(ctx, width, height, stars, t, { scenery: true, fading: entering, marked: credit === 'always' || document.fullscreenElement === frame });
  }

  function frameLoop(now) {
    raf = 0;
    if (!playing || document.hidden) return;
    const step = Math.min(0.1, (now - last) / 1000);
    t = (t + step) % DRIFT.T;
    glowClock = (glowClock + step) % glowCycle;
    if (entering && starsOn) { arrived += step; entering = arrived < entrance.spread + entrance.fade; }
    if (backdropFade && backdropAlpha < 1) backdropAlpha = Math.min(1, backdropAlpha + step / backdropFade);
    last = now;
    draw();
    raf = requestAnimationFrame(frameLoop);
  }
  function start() {
    if (raf || !playing || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frameLoop);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // Size the canvas straight away; rebuild the field once resizing settles (same seed, new aspect).
  const resizeObserver = new ResizeObserver(() => {
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    if (!w || !hh) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hh * dpr);
    width = w; height = hh;
    if (!stars.length) return rebuild();
    draw();
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(rebuild, 150);
  });
  resizeObserver.observe(canvas);

  // Theme changes (the chooser, or System following the OS) both end in a data-theme change on <html>.
  const themeObserver = new MutationObserver(readTheme);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const colourScheme = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const onScheme = () => requestAnimationFrame(readTheme);
  colourScheme?.addEventListener('change', onScheme);

  const onVisibility = () => { if (document.hidden) stop(); else start(); };
  document.addEventListener('visibilitychange', onVisibility);

  const onFullscreenChange = () => {
    const on = document.fullscreenElement === frame;
    draw();
    if (onFullscreen) onFullscreen(on);
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  exitButton.addEventListener('click', () => { if (document.fullscreenElement === frame) document.exitFullscreen(); });

  readTheme();
  start();

  return {
    element: frame,
    isPlaying: () => playing,
    setLabel(text) { canvas.setAttribute('aria-label', text); },
    // A square canvas of the current moment, laid out for `size` px (the same seed, so the same picture as the square view).
    snapshot(size = 1200) {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      paint(c.getContext('2d'), size, size, driftField({ colours, seed: currentSeed, width: size, height: size }), t);
      return c;
    },
    // For the GIF export: a function that draws the loop at `size` px and returns RGBA pixels for frame i of `fps`.
    // Frame 0 is the start of the drift period, so exactly period × fps frames loop without a seam. The live canvas isn't touched.
    frameSource(size, fps) {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const g = c.getContext('2d', { willReadFrequently: true });
      const list = driftField({ colours, seed: currentSeed, width: size, height: size });
      return (i) => {
        paint(g, size, size, list, i / fps);
        return g.getImageData(0, 0, size, size).data;
      };
    },
    setPlaying(on) {
      playing = !!on;
      if (playing) start(); else stop();
    },
    play()  { this.setPlaying(true); },
    pause() { this.setPlaying(false); },
    // Staged entrance: bring the background up over `seconds`, and set the stars arriving.
    revealBackdrop(seconds = 3) { backdropFade = Math.max(0.01, seconds); },
    startStars() { starsOn = true; },
    setBackdrop(next) { kind = next; draw(); },
    setImage(img) { image = img; draw(); },
    setSeed(n) {
      currentSeed = n;
      rebuild();
    },
    toggleFullscreen() {
      if (document.fullscreenElement === frame) return document.exitFullscreen();
      if (frame.requestFullscreen) return frame.requestFullscreen();
    },
    destroy() {
      stop();
      clearTimeout(rebuildTimer);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      colourScheme?.removeEventListener('change', onScheme);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      if (document.fullscreenElement === frame) document.exitFullscreen();
    },
  };
}
