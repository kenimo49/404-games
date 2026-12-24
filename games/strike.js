/*! 404 Games — strike | MIT | https://github.com/kenimo49/404-games
 * Proofread the falling words. Move the pen between lanes and strike out
 * the AI-sounding ones in the strike row; leave the plain words alone.
 * Three unstruck AI words reach the bottom and the page smells: game over.
 *
 * Usage:
 *   <div data-404-game="strike" data-lang="ja"></div>
 *   <script src="strike.js"></script>
 * or programmatically: Games404.strike.mount(element)
 * Language: data-lang on the container, else <html lang>; "ja*" = Japanese.
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'strike';
  var W = 420, H = 330;
  var LANES = 4, MX = 14, LW = (W - MX * 2) / LANES;
  var TOP = 44;                       // spawn row
  var ZY = 256, ZH = 40;              // strike zone centre / height
  var BOT = 284;                      // a word past here is settled
  var PY = 298;                       // pen nib tip row
  var LIVES = 3;

  var WORDS = {
    ja: {
      slop: ['齟齬', '温度感', '多角的な', '前向きに検討', '羅針盤', '落とし穴', 'ソリューション',
        'ケースバイケース', '圧倒的', '言うまでもなく', 'させていただく', 'まとめると',
        '重く受け止める', '求められている', '寄り添う', '本質的な', '幅広い'],
      plain: ['明日', '資料', '三件', '締め切り', '送ります', '会議室', '金曜', '見積もり', '二時', '修正版']
    },
    en: {
      slop: ['delve', 'tapestry', 'leverage', 'seamless', 'robust', 'navigate', 'landscape',
        'game-changer', 'unlock', 'elevate', 'synergy', 'holistic', 'cutting-edge'],
      plain: ['Friday', 'invoice', '3 pm', 'draft', 'room B', 'two pages']
    }
  };
  var TEXT = {
    ja: { title: 'トル', sub: 'AIっぽい言葉だけ線で消す', hint: '← → で移動 ・ Space / タップで消す',
      cut: 'トル', aria: '404 ミニゲーム トル — AIっぽい言葉だけを線で消す', smell: 'におい',
      over: 'においが残った' },
    en: { title: 'STRIKE', sub: 'cut only the AI words', hint: '← → move · space / tap to strike',
      cut: 'cut', aria: '404 strike mini game — strike out only the AI-sounding words', smell: 'smell',
      over: 'the page smells' }
  };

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

  function serif(px, ja) {
    return '700 ' + px + 'px ' + (ja ? '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif'
      : 'Georgia, "Times New Roman", serif');
  }
  function laneX(i) { return MX + LW * (i + 0.5); }

  function mount(root) {
    var lang = (root.getAttribute('data-lang') || document.documentElement.lang || 'en').toLowerCase();
    var ja = lang.indexOf('ja') === 0;
    var T = TEXT[ja ? 'ja' : 'en'], WL = WORDS[ja ? 'ja' : 'en'];
    var canvas = makeCanvas(root, T.aria);
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> play -> over
    var st = 'idle';
    var raf = 0, last = 0, overAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var words, score, lives, elapsed, spawnT, lane, penX, flash, swing, lastWord, dragging = false;

    function reset() {
      words = []; score = 0; lives = LIVES; elapsed = 0; spawnT = 0.4;
      lane = 1; penX = laneX(1); flash = 0; swing = 0; lastWord = '';
    }
    reset();

    function start() { reset(); st = 'play'; canvas.focus(); }

    function fit(text) {
      var px = ja ? 19 : 18;
      ctx.font = serif(px, ja);
      while (px > 10 && ctx.measureText(text).width > LW - 12) { px--; ctx.font = serif(px, ja); }
      return px;
    }
    function spawn() {
      var free = [];
      for (var i = 0; i < LANES; i++) {
        var ok = true;
        for (var j = 0; j < words.length; j++) {
          if (words[j].lane === i && words[j].y < TOP + 62) { ok = false; break; }
        }
        if (ok) free.push(i);
      }
      if (!free.length) return;
      var slop = Math.random() < 0.58;
      var list = slop ? WL.slop : WL.plain, text;
      do { text = list[Math.floor(Math.random() * list.length)]; } while (text === lastWord && list.length > 1);
      lastWord = text;
      words.push({ lane: free[Math.floor(Math.random() * free.length)], y: TOP, text: text, slop: slop,
        px: fit(text), state: 'fall', t: 0 });
    }

    function strike() {
      swing = 0.18;
      var best = null, bd = ZH / 2 + 6;
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (w.state !== 'fall' || w.lane !== lane) continue;
        var d = Math.abs(w.y - ZY);
        if (d <= bd) { bd = d; best = w; }
      }
      if (!best) return;
      best.t = 0;
      if (best.slop) { best.state = 'struck'; score += 10; }
      else { best.state = 'wrong'; score = Math.max(0, score - 10); flash = 0.35; }
    }

    function moveTo(i) { lane = Math.max(0, Math.min(LANES - 1, i)); }

    function gameOver() {
      st = 'over';
      flash = 0;
      overAt = performance.now();
      if (score > hi) { hi = score; saveHi(hi); }
      announce(root, T.over + '. score ' + score);
    }

    function update(dt) {
      elapsed += dt;
      var speed = Math.min(100, 30 + elapsed * 1.1);
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = Math.max(0.5, 1.6 - elapsed * 0.018) * (0.75 + Math.random() * 0.5); }
      penX += (laneX(lane) - penX) * Math.min(1, dt * 18);
      if (flash > 0) flash -= dt;
      if (swing > 0) swing -= dt;
      for (var i = words.length - 1; i >= 0; i--) {
        var w = words[i];
        w.t += dt;
        if (w.state === 'fall') {
          w.y += speed * dt;
          if (w.y > BOT) {
            w.t = 0;
            if (w.slop) { w.state = 'smell'; lives--; flash = 0.25; }
            else { w.state = 'pass'; score += 1; }
          }
        } else if (w.t > 0.7) words.splice(i, 1);
      }
      if (lives <= 0) gameOver();
    }

    /* ---- drawing ---- */
    function draw() {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawPaper();
      drawWords();
      drawPen();
      drawHud();
      if (flash > 0) {
        ctx.fillStyle = th.accent;
        ctx.globalAlpha = Math.min(0.18, flash * 0.5);
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      if (st === 'idle') overlay(T.title, T.sub, T.hint);
      else if (st === 'over') overlay('SCORE ' + score, 'HI ' + hi, T.over);
    }

    function drawPaper() {
      var y;
      ctx.strokeStyle = th.fg;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.09;
      for (y = TOP + 12; y < H; y += 24) {
        ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
      }
      // lane gutters as dotted rules
      ctx.globalAlpha = 0.12;
      ctx.setLineDash([2, 5]);
      for (var i = 1; i < LANES; i++) {
        var x = Math.round(MX + LW * i) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, TOP - 10); ctx.lineTo(x, BOT); ctx.stroke();
      }
      ctx.setLineDash([]);
      // strike row: a faint band with proofreader's corner ticks
      ctx.fillStyle = th.accent;
      ctx.globalAlpha = 0.07;
      ctx.fillRect(MX, ZY - ZH / 2, W - MX * 2, ZH);
      ctx.strokeStyle = th.accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      var a = ZY - ZH / 2, b = ZY + ZH / 2;
      ctx.beginPath();
      ctx.moveTo(MX + 8, a); ctx.lineTo(MX, a); ctx.lineTo(MX, b); ctx.lineTo(MX + 8, b);
      ctx.moveTo(W - MX - 8, a); ctx.lineTo(W - MX, a); ctx.lineTo(W - MX, b); ctx.lineTo(W - MX - 8, b);
      ctx.stroke();
      // the pen's lane
      ctx.globalAlpha = 0.1;
      ctx.fillRect(penX - LW / 2 + 3, ZY - ZH / 2 + 3, LW - 6, ZH - 6);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
    }

    function drawWords() {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var i = 0; i < words.length; i++) {
        var w = words[i], x = laneX(w.lane), y = w.y;
        ctx.font = serif(w.px, ja);
        var tw = ctx.measureText(w.text).width;
        var fade = w.state === 'fall' ? 1 : Math.max(0, 1 - w.t / 0.7);
        if (w.state === 'wrong') x += Math.sin(w.t * 60) * 3 * fade;
        if (w.state === 'smell') y += w.t * 10;
        ctx.fillStyle = th.fg;
        ctx.globalAlpha = (w.state === 'fall' ? 1 : 0.85) * fade;
        ctx.fillText(w.text, x, y);
        if (w.state === 'struck' || w.state === 'wrong') {
          var k = Math.min(1, w.t / 0.12), half = tw / 2 + 4;
          ctx.strokeStyle = w.state === 'struck' ? th.accent : th.fg;
          ctx.lineWidth = 2.5;
          ctx.globalAlpha = fade;
          ctx.beginPath();
          ctx.moveTo(x - half, y + 1);
          ctx.lineTo(x - half + half * 2 * k, y - 1);
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.font = w.state === 'struck' ? serif(12, ja) : font(12);
          ctx.fillStyle = w.state === 'struck' ? th.accent : th.fg;
          ctx.fillText(w.state === 'struck' ? T.cut + ' +10' : '-10', x + Math.min(half, LW / 2 - 18), y - 18 - w.t * 12);
        } else if (w.state === 'smell') {
          // a wavy whiff rising off the missed word
          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = fade;
          for (var n = -1; n <= 1; n++) {
            ctx.beginPath();
            for (var q = 0; q <= 12; q++) {
              var yy = y - 14 - q * 1.5, xx = x + n * 10 + Math.sin(q * 0.8 + w.t * 8) * 2.5;
              if (q) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
            }
            ctx.stroke();
          }
          ctx.lineWidth = 1;
        } else if (w.state === 'pass') {
          ctx.font = font(11);
          ctx.fillText('+1', x, y - 16);
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawPen() {
      var x = penX, y = PY - (swing > 0 ? Math.sin(swing / 0.18 * Math.PI) * 8 : 0);
      ctx.fillStyle = th.fg;
      // nib: pointed tip, shoulders, then the grip below
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 12);
      ctx.lineTo(x - 7, y + 17);
      ctx.lineTo(x + 7, y + 17);
      ctx.lineTo(x + 7, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x - 9, y + 19, 18, H - y - 19);
      ctx.strokeStyle = overlayBg(ctx, th);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 13); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = th.accent;
      ctx.beginPath(); ctx.arc(x, y + 1.5, 2, 0, Math.PI * 2); ctx.fill();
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
      ctx.font = ja ? serif(12, true) : font(12);
      ctx.fillText(T.smell, W - 70, 23);
      ctx.globalAlpha = 1;
      for (var i = 0; i < LIVES; i++) {
        var cx = W - 54 + i * 18, cy = 19;
        ctx.strokeStyle = th.fg;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        if (i < lives) { ctx.fillStyle = th.fg; ctx.fill(); }
        else { ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1; }
      }
      ctx.lineWidth = 1;
    }

    function overlay(title, sub, note) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.9;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = st === 'idle' && ja ? serif(24, true) : font(20);
      ctx.fillText(title, W / 2, H / 2 - 32);
      ctx.font = st === 'idle' && ja ? serif(14, true) : font(14);
      ctx.fillText(sub, W / 2, H / 2 - 8);
      drawPlay(ctx, W / 2, H / 2 + 24, 12);
      if (note) {
        ctx.globalAlpha = 0.7;
        ctx.font = ja ? serif(12, true) : font(12);
        ctx.fillText(note, W / 2, H / 2 + 60);
        ctx.globalAlpha = 1;
      }
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      if (st === 'play') update(dt);
      idleT += dt;
      if (st === 'play' || st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw();
      }
      raf = requestAnimationFrame(loop);
    }

    function laneAt(e) {
      var r = canvas.getBoundingClientRect();
      var x = (e.clientX - r.left) / (r.width || W) * W;
      return Math.floor((x - MX) / LW);
    }
    function onPointer(e) {
      e.preventDefault();
      canvas.focus();
      if (st === 'idle') return start();
      if (st === 'over') { if (performance.now() - overAt > 400) start(); return; }
      dragging = true;
      moveTo(laneAt(e));
      strike();
    }
    function onMove(e) { if (dragging && st === 'play') moveTo(laneAt(e)); }
    function onUp() { dragging = false; }
    function onKey(e) {
      if (document.activeElement !== canvas) return;
      var c = e.code;
      if (c === 'ArrowLeft' || c === 'ArrowRight') {
        e.preventDefault();
        if (st === 'play') moveTo(lane + (c === 'ArrowLeft' ? -1 : 1));
      } else if (c === 'Space' || c === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (st === 'play') strike();
        else if (st === 'idle' || performance.now() - overAt > 400) start();
      }
    }
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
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
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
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
