/*! 404 Games — needle | MIT | https://github.com/kenimo49/404-games
 * Stop the needle at 404. It sweeps a 300-500 scale, faster every round;
 * the closer you stop it, the more points. Five rounds.
 *
 * Usage:
 *   <div data-404-game="needle"></div>
 *   <script src="needle.js"></script>
 * or programmatically: Games404.needle.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'needle';
  var W = 420, H = 330;
  var VMIN = 300, VMAX = 500, TARGET = 404;
  var X0 = 30, X1 = 390;              // scale ends on the canvas
  var RY = 150, RH = 56;              // ruler band
  var SPEEDS = [110, 160, 220, 290, 370]; // scale units per second, one per round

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

  function xOf(v) { return X0 + (v - VMIN) / (VMAX - VMIN) * (X1 - X0); }
  function eventTime(e) {
    var t = e && e.timeStamp;
    var now = performance.now();
    return (t && t > 0 && t <= now + 1) ? t : now;
  }
  function points(err) { return Math.max(0, Math.round(100 - err * 4)); }

  function mount(root) {
    var canvas = makeCanvas(root, '404 needle mini game — stop the sweeping needle at 404');
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> sweep -> stopped -> sweep ... -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var round, score, val, sweepAt, phase, lastErr, lastPts;

    function reset() { round = 0; score = 0; val = VMIN; lastErr = 0; lastPts = 0; }
    reset();

    // triangle wave over the scale: position is a pure function of time,
    // so the stop is read at the input event's timestamp, not the last frame
    function valueAt(t) {
      var span = VMAX - VMIN;
      var d = (phase + (t - sweepAt) / 1000 * SPEEDS[round]) % (span * 2);
      return VMIN + (d < span ? d : span * 2 - d);
    }
    function sweep() {
      st = 'sweep';
      sweepAt = performance.now();
      phase = Math.random() * (VMAX - VMIN) * 2;
    }
    function start() { reset(); sweep(); canvas.focus(); }

    function stop(t) {
      val = valueAt(t);
      lastErr = Math.abs(val - TARGET);
      lastPts = points(lastErr);
      score += lastPts;
      st = 'stopped';
      pausedAt = performance.now();
      announce(root, val.toFixed(1) + ', ' + lastPts + ' points');
    }

    function action(e) {
      if (st === 'idle') return start();
      if (st === 'sweep') return stop(eventTime(e));
      if (performance.now() - pausedAt < 400) return;
      if (st === 'over') return start();
      round++;
      if (round < SPEEDS.length) return sweep();
      round = SPEEDS.length - 1;
      st = 'over';
      pausedAt = performance.now();
      announce(root, 'game over. score ' + score);
      if (score > hi) { hi = score; saveHi(hi); }
    }

    /* ---- drawing ---- */
    function draw() {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawScale();
      drawTarget();
      drawNeedle();
      drawResult();
      drawHud();

      if (st === 'idle') overlay('NEEDLE', 'stop it at 404');
      else if (st === 'over') overlay('SCORE ' + score, 'HI ' + hi);
    }

    function drawScale() {
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.06;
      ctx.fillRect(X0 - 12, RY, X1 - X0 + 24, RH);
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(X0 - 12, RY, X1 - X0 + 24, RH);
      ctx.lineWidth = 1;
      ctx.font = font(10);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      for (var v = VMIN; v <= VMAX; v += 2) {
        var x = Math.round(xOf(v)) + 0.5;
        var len = v % 50 === 0 ? 24 : (v % 10 === 0 ? 15 : 7);
        ctx.globalAlpha = v % 10 === 0 ? 0.8 : 0.4;
        ctx.beginPath();
        ctx.moveTo(x, RY);
        ctx.lineTo(x, RY + len);
        ctx.stroke();
        if (v % 50 === 0) { ctx.globalAlpha = 0.8; ctx.fillText(String(v), x, RY + RH - 8); }
      }
      ctx.globalAlpha = 1;
    }

    function drawTarget() {
      var x = Math.round(xOf(TARGET)) + 0.5;
      ctx.strokeStyle = th.fg;
      ctx.fillStyle = th.fg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, RY - 14);
      ctx.lineTo(x, RY + 30);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.font = font(16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(TARGET), x, RY - 20);
    }

    function drawNeedle() {
      if (st === 'idle') return;
      var x = xOf(val);
      ctx.strokeStyle = th.accent;
      ctx.fillStyle = th.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, RY - 4);
      ctx.lineTo(x, RY + RH + 18);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, RY + RH + 14);
      ctx.lineTo(x - 7, RY + RH + 27);
      ctx.lineTo(x + 7, RY + RH + 27);
      ctx.closePath();
      ctx.fill();
    }

    function drawResult() {
      if (st !== 'stopped') return;
      var x = xOf(val), tx = xOf(TARGET);
      var y = RY + RH + 44;
      // the miss as a bracket between the needle and the 404 mark
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(tx + 0.5, RY + 30);
      ctx.lineTo(tx + 0.5, y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = font(18);
      var diff = val - TARGET;
      ctx.fillText(lastErr < 0.5 ? 'PERFECT' : (diff > 0 ? '+' : '-') + lastErr.toFixed(1), W / 2, y + 34);
      ctx.font = font(13);
      ctx.globalAlpha = 0.75;
      ctx.fillText(val.toFixed(1) + '   +' + lastPts, W / 2, y + 54);
      ctx.globalAlpha = 1;
    }

    function drawHud() {
      ctx.fillStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(score), 12, 24);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + hi, 70, 24);
      ctx.textAlign = 'right';
      ctx.fillText((round + 1) + '/' + SPEEDS.length, W - 12, 24);
      ctx.globalAlpha = 1;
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
      if (sub) { ctx.font = font(14); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      if (st === 'sweep') val = valueAt(performance.now());
      idleT += dt;
      if (st === 'sweep' || st !== drawnSt || idleT > 0.25) {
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
      if (e.code === 'Space' || e.code === 'Enter') {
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
