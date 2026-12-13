/*! 404 Games — ruler | MIT | https://github.com/kenimo49/404-games
 * Ruler drop: the classic reaction-time experiment. A ruler falls between your
 * fingers; catch it. The mark you caught it at is the distance it fell, and
 * d = 1/2 g t^2 turns that into your reaction time. Five drops, then the average.
 *
 * Usage:
 *   <div data-404-game="ruler"></div>
 *   <script src="ruler.js"></script>
 * or programmatically: Games404.ruler.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'ruler';
  var W = 420, H = 330;
  var G = 9.80665;          // m/s^2
  var LEN = 60;             // ruler length in cm (anything past it is a miss: ~350 ms)
  var PX = 4;               // canvas px per cm
  var FINGER_Y = 276;       // the 0 mark starts level with the fingers
  var RX = 180, RW = 60;    // ruler x and width
  var DROPS = 5;

  /* ---- shared kit (duplicated in every game file so each stays standalone) ---- */
  function readTheme(el) {
    var cs = window.getComputedStyle(el);
    function v(n, f) { var x = cs.getPropertyValue(n); x = x && x.trim(); return x || f; }
    var fg = v('--g404-fg', cs.color || '#1f2937');
    return { fg: fg, bg: v('--g404-bg', 'transparent'), accent: v('--g404-accent', fg) };
  }
  function loadHi() { try { return Math.max(0, parseInt(localStorage.getItem('g404:hi:' + NAME), 10) || 0); } catch (e) { return 0; } }
  function saveHi(s) { try { localStorage.setItem('g404:hi:' + NAME, String(s)); } catch (e) {} }
  function makeCanvas(root, label) {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    c.style.display = 'block';
    c.style.width = '100%';
    c.style.maxWidth = W + 'px';
    c.style.margin = '0 auto';
    c.style.touchAction = 'manipulation';
    c.style.outline = 'none';
    c.style.cursor = 'pointer';
    c.setAttribute('tabindex', '0');
    // keyboard-only focus ring: pointer interactions keep the canvas clean
    c.addEventListener('pointerdown', function () { c.g404PointerDown = true; });
    c.addEventListener('focus', function () {
      if (!c.g404PointerDown) c.style.outline = '2px solid currentColor';
      c.g404PointerDown = false;
    });
    c.addEventListener('blur', function () { c.style.outline = 'none'; });
    c.setAttribute('role', 'application');
    c.setAttribute('aria-label', label);
    root.appendChild(c);
    return c;
  }
  function font(px) { return '700 ' + px + 'px ui-monospace, Menlo, Consolas, monospace'; }
  function drawPlay(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r);
    ctx.lineTo(x - r * 0.6, y + r);
    ctx.lineTo(x + r, y);
    ctx.closePath();
    ctx.fill();
  }
  /* overlay/eye contrast: with no --g404-bg, pick black/white from fg luminance
     (a light fg means a dark page, so the overlay box must be dark too) */
  function overlayBg(ctx, th) {
    if (th.bg !== 'transparent') return th.bg;
    ctx.save();
    ctx.fillStyle = th.fg;
    var norm = String(ctx.fillStyle);
    ctx.restore();
    var r = 255, g = 255, b = 255;
    var m = /^#([0-9a-f]{6})/i.exec(norm);
    if (m) {
      r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16);
    } else {
      m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(norm);
      if (m) { r = +m[1]; g = +m[2]; b = +m[3]; }
    }
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 140 ? '#111418' : '#ffffff';
  }
  // screen-reader announcement (aria-live) for game-over states
  function announce(root, msg) {
    var el = root.g404Live;
    if (!el) {
      el = document.createElement('span');
      el.setAttribute('aria-live', 'polite');
      el.style.position = 'absolute';
      el.style.width = '1px';
      el.style.height = '1px';
      el.style.overflow = 'hidden';
      el.style.clip = 'rect(0 0 0 0)';
      root.appendChild(el);
      root.g404Live = el;
    }
    el.textContent = msg;
  }
  /* ---- end shared kit ---- */

  function cmAt(sec) { return 0.5 * G * sec * sec * 100; }
  function eventTime(e) {
    // pointer/key timestamps share performance.now()'s clock and skip a frame of latency
    var t = e && e.timeStamp;
    var now = performance.now();
    return (t && t > 0 && t <= now + 1) ? t : now;
  }

  function mount(root) {
    var canvas = makeCanvas(root, '404 ruler drop — catch the falling ruler to measure your reaction time');
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var best = loadHi(); // lower is better: the best (lowest) average in ms, 0 = none yet
    // idle -> wait -> fall -> caught|early|miss -> wait ... -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var results, dropAt, fell, caughtMs;

    function reset() { results = []; fell = 0; caughtMs = 0; }
    reset();

    function arm() {
      st = 'wait';
      fell = 0;
      dropAt = performance.now() + 1200 + Math.random() * 2000;
    }
    function start() { reset(); arm(); canvas.focus(); }
    function pause(next) { st = next; pausedAt = performance.now(); }

    function finish() {
      var sum = 0, lo = Infinity;
      for (var i = 0; i < results.length; i++) { sum += results[i]; lo = Math.min(lo, results[i]); }
      var avg = Math.round(sum / results.length);
      pause('over');
      announce(root, 'average reaction time ' + avg + ' milliseconds');
      if (!best || avg < best) { best = avg; saveHi(best); }
    }

    function action(e) {
      var t = eventTime(e);
      if (st === 'idle') return start();
      if (st === 'wait') {
        if (t < dropAt) { pause('early'); announce(root, 'too early'); return; }
        st = 'fall'; // the drop began between frames: fall through and catch it
      }
      if (st === 'fall') {
        var sec = (t - dropAt) / 1000;
        fell = cmAt(sec);
        if (fell >= LEN) { fell = LEN; pause('miss'); announce(root, 'missed'); return; }
        caughtMs = Math.round(sec * 1000);
        results.push(caughtMs);
        pause('caught');
        announce(root, caughtMs + ' milliseconds, ' + fell.toFixed(1) + ' centimeters');
        return;
      }
      if (performance.now() - pausedAt < 400) return;
      if (st === 'over') return start();
      if (results.length >= DROPS) return finish();
      arm();
    }

    function update() {
      var now = performance.now();
      if (st === 'wait' && now >= dropAt) st = 'fall';
      if (st === 'fall') {
        fell = cmAt((now - dropAt) / 1000);
        if (fell >= LEN) { fell = LEN; pause('miss'); announce(root, 'missed'); }
      }
    }

    /* ---- drawing ---- */
    function draw() {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawRuler();
      drawFingers();
      drawNeedle();
      drawLog();
      drawHud();

      if (st === 'idle') overlay('RULER DROP', 'catch it: ' + DROPS + ' drops = your reaction time');
      else if (st === 'over') overlay(avgText(), 'HI ' + best + ' ms');
    }

    function drawRuler() {
      var bottom = FINGER_Y + fell * PX;
      var top = bottom - LEN * PX;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 34, W, H - 34);
      ctx.clip();
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.06;
      ctx.fillRect(RX, top, RW, LEN * PX);
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = th.fg;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(RX, top, RW, LEN * PX);
      ctx.lineWidth = 1;
      ctx.font = font(10);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (var c = 0; c <= LEN; c++) {
        var y = Math.round(bottom - c * PX) + 0.5;
        var len = c % 10 === 0 ? 22 : (c % 5 === 0 ? 14 : 7);
        ctx.globalAlpha = c % 5 === 0 ? 0.8 : 0.45;
        ctx.beginPath();
        ctx.moveTo(RX, y);
        ctx.lineTo(RX + len, y);
        ctx.stroke();
        if (c % 10 === 0 && c > 0 && c < LEN) { ctx.globalAlpha = 0.8; ctx.fillText(String(c), RX + 26, y); }
      }
      ctx.restore();
    }

    function drawFingers() {
      // open while waiting, pinched on the ruler once caught
      var shut = st === 'caught';
      var gap = shut ? 0 : 14;
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.85;
      pill(RX - 58 - gap, FINGER_Y - 9, 58, 18);
      pill(RX + RW + gap, FINGER_Y - 9, 58, 18);
      ctx.globalAlpha = 1;
    }
    function pill(x, y, w, h) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2);
      else ctx.rect(x, y, w, h);
      ctx.fill();
    }

    function drawNeedle() {
      if (st !== 'caught' && st !== 'miss') return;
      ctx.strokeStyle = th.accent;
      ctx.fillStyle = th.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(RX - 72, FINGER_Y + 0.5);
      ctx.lineTo(RX + RW + 72, FINGER_Y + 0.5);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(RX + RW + 72, FINGER_Y);
      ctx.lineTo(RX + RW + 82, FINGER_Y - 6);
      ctx.lineTo(RX + RW + 82, FINGER_Y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.font = font(15);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      if (st === 'caught') {
        ctx.fillText(caughtMs + ' ms', RX + RW + 4, FINGER_Y - 34);
        ctx.font = font(11);
        ctx.fillText(fell.toFixed(1) + ' cm', RX + RW + 4, FINGER_Y - 18);
      } else {
        ctx.fillText('MISSED', RX + RW + 4, FINGER_Y - 18);
      }
    }

    function drawLog() {
      ctx.fillStyle = th.fg;
      ctx.font = font(12);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      for (var i = 0; i < DROPS; i++) {
        ctx.globalAlpha = i < results.length ? 0.85 : 0.3;
        ctx.fillText((i + 1) + '  ' + (i < results.length ? results[i] + ' ms' : '---'), W - 14, 62 + i * 20);
      }
      ctx.globalAlpha = 1;
      if (st === 'wait' || st === 'early') {
        ctx.textAlign = 'left';
        ctx.font = font(14);
        ctx.fillText(st === 'early' ? 'TOO EARLY' : 'READY...', 14, 62);
      }
    }

    function drawHud() {
      ctx.fillStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(Math.min(results.length + (st === 'over' ? 0 : 1), DROPS) + '/' + DROPS, 12, 24);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + (best ? best + ' ms' : '---'), 70, 24);
      ctx.globalAlpha = 1;
    }

    function avgText() {
      var sum = 0;
      for (var i = 0; i < results.length; i++) sum += results[i];
      return 'AVG ' + Math.round(sum / Math.max(1, results.length)) + ' ms';
    }

    function overlay(title, sub) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = font(20);
      ctx.fillText(title, W / 2, H / 2 - 30);
      if (sub) { ctx.font = font(13); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var gap = last ? t - last : 0;
      var dt = Math.min(0.05, gap / 1000);
      last = t;
      // frames stopped (background tab): a drop that ran unseen is not a miss, re-arm it
      if (gap > 250 && (st === 'wait' || st === 'fall')) arm();
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      update();
      // only the fall moves; everything else is a still scene redrawn at ~4fps
      idleT += dt;
      if (st === 'fall' || st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw();
      }
      raf = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      e.preventDefault();
      canvas.focus();
      action(e);
    }
    function onKey(e) {
      if (document.activeElement !== canvas) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') {
        e.preventDefault();
        if (!e.repeat) action(e);
      }
    }
    canvas.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    raf = requestAnimationFrame(loop);

    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () {
        var cw = Math.max(1, canvas.clientWidth || W);
        var dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(cw * (H / W) * dpr);
        idleT = 1;
      });
      ro.observe(canvas);
    }

    return {
      destroy: function () {
        destroyed = true;
        cancelAnimationFrame(raf);
        document.removeEventListener('keydown', onKey);
        if (ro) ro.disconnect();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  window.Games404 = window.Games404 || {};
  window.Games404[NAME] = { name: NAME, mount: mount };
  function auto() {
    var els = document.querySelectorAll('[data-404-game]');
    for (var i = 0; i < els.length; i++) {
      var v = els[i].getAttribute('data-404-game');
      if ((v === NAME || v === '') && !els[i].g404Mounted) {
        els[i].g404Mounted = true;
        mount(els[i]);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
