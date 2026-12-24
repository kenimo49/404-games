/*! 404 Games — build | MIT | https://github.com/kenimo49/404-games
 * Build a PC. Parts ride a conveyor into the case: CPU, memory, GPU, SSD, fan, power
 * supply. Let the parts in and they bolt onto the board; flick the food away
 * (steak, carrot, and later the look-alikes: a chocolate bar that is almost an
 * SSD, a stick of gum that is almost a memory module, a donut that is almost a
 * fan). Right arrow / right half lets the thing in early, left arrow / left
 * half flicks it; do nothing and it rides in. Finish a PC and it powers on, then the next one comes faster. Three
 * misses and it is over. UI in Japanese or English (data-lang on the
 * container, else <html lang>).
 *
 * Usage:
 *   <div data-404-game="build"></div>
 *   <script src="build.js"></script>
 * or programmatically: Games404.build.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'build';
  var W = 420, H = 330;
  var LIVES = 3;
  var NEED = ['cpu', 'ram', 'ram', 'gpu', 'ssd', 'fan', 'psu'];
  var EASY = ['steak', 'carrot', 'broccoli', 'fish'];
  var HARD = ['choco', 'gum', 'donut', 'sandwich'];
  // drawn size on the line [w, h]
  var SIZE = {
    cpu: [40, 40], ram: [74, 18], gpu: [88, 32], ssd: [66, 16], fan: [42, 42], psu: [62, 42],
    steak: [62, 40], carrot: [70, 22], broccoli: [44, 44], fish: [72, 30],
    choco: [66, 18], gum: [74, 14], donut: [42, 42], sandwich: [88, 32]
  };

  var STR = {
    ja: { title: 'PC を組む', sub: 'パーツは入れる、食べ物ははじく',
          beltKeys: '→ 入れる   ← はじく', beltTap: '右を押す=入れる  左を押す=はじく',
          built: '台目 完成', miss: 'ミス', boot: '起動しました', best: 'ベスト ', pcs: '台',
          aria: '404 PC 組み立てミニゲーム — パーツはケースに入れ、食べ物ははじく' },
    en: { title: 'BUILD', sub: 'parts in, food out',
          beltKeys: '→ let in   ← flick', beltTap: 'right side: in · left side: flick',
          built: ' built', miss: 'MISS', boot: 'POST OK', best: 'best ', pcs: ' PCs',
          aria: '404 build mini game — let PC parts into the case, flick the food away' }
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

  function pickLang(root) {
    var l = root.getAttribute('data-lang') || document.documentElement.lang || '';
    return /^ja/i.test(l) ? 'ja' : 'en';
  }
  function isPart(k) { return SIZE[k] && NEED.indexOf(k) >= 0; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return 1 - (1 - t) * (1 - t) * (1 - t); }

  /* ---- things, drawn centred at 0,0 in a w x h box ---- */
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function fanDisc(ctx, r, spin, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
    for (var i = 0; i < 5; i++) {
      var a = spin + i * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
      ctx.quadraticCurveTo(Math.cos(a + 0.5) * r * 0.75, Math.sin(a + 0.5) * r * 0.75, Math.cos(a + 0.9) * r * 0.92, Math.sin(a + 0.9) * r * 0.92);
      ctx.stroke();
    }
  }
  function drawThing(ctx, k, w, h, th, spin) {
    var fg = th.fg, ac = th.accent, x = -w / 2, y = -h / 2, i;
    ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    switch (k) {
      case 'cpu':
        ctx.strokeStyle = fg;
        for (i = 0; i < 6; i++) {
          var p = x + 6 + i * (w - 12) / 5;
          ctx.beginPath(); ctx.moveTo(p, y); ctx.lineTo(p, y + 4); ctx.moveTo(p, y + h); ctx.lineTo(p, y + h - 4); ctx.stroke();
          var q = y + 6 + i * (h - 12) / 5;
          ctx.beginPath(); ctx.moveTo(x, q); ctx.lineTo(x + 4, q); ctx.moveTo(x + w, q); ctx.lineTo(x + w - 4, q); ctx.stroke();
        }
        rr(ctx, x + 4, y + 4, w - 8, h - 8, 2); ctx.stroke();
        ctx.fillStyle = ac; rr(ctx, x + w * 0.3, y + h * 0.3, w * 0.4, h * 0.4, 2); ctx.fill();
        break;
      case 'ram':
        ctx.strokeStyle = fg; rr(ctx, x, y, w, h - 4, 2); ctx.stroke();
        ctx.fillStyle = ac;
        for (i = 0; i < 6; i++) ctx.fillRect(x + 5 + i * (w - 10) / 6, y + 3, (w - 10) / 6 - 3, h - 11);
        ctx.strokeStyle = fg;
        for (i = 0; i < 14; i++) { var t = x + 4 + i * (w - 8) / 14; ctx.beginPath(); ctx.moveTo(t, y + h - 4); ctx.lineTo(t, y + h); ctx.stroke(); }
        break;
      case 'gpu':
        ctx.strokeStyle = fg; rr(ctx, x + 4, y, w - 4, h - 4, 3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x, y + h); ctx.lineTo(x + 4, y + h); ctx.stroke();
        ctx.save(); ctx.translate(x + 4 + (w - 4) * 0.3, y + (h - 4) / 2); fanDisc(ctx, (h - 4) * 0.38, spin, ac); ctx.restore();
        ctx.save(); ctx.translate(x + 4 + (w - 4) * 0.7, y + (h - 4) / 2); fanDisc(ctx, (h - 4) * 0.38, -spin, ac); ctx.restore();
        ctx.fillStyle = fg; ctx.fillRect(x + w * 0.35, y + h - 4, w * 0.4, 3);
        break;
      case 'ssd':
        ctx.strokeStyle = fg; rr(ctx, x, y, w, h, 2); ctx.stroke();
        ctx.fillStyle = ac; ctx.fillRect(x + w * 0.18, y + 3, w * 0.34, h - 6); ctx.fillRect(x + w * 0.58, y + 3, w * 0.18, h - 6);
        ctx.beginPath(); ctx.arc(x + w - 4, y + h / 2, 2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = fg; for (i = 0; i < 5; i++) ctx.fillRect(x + 1, y + 2 + i * (h - 4) / 5, 3, (h - 4) / 5 - 1.5);
        break;
      case 'fan':
        ctx.strokeStyle = fg; rr(ctx, x, y, w, h, 4); ctx.stroke();
        ctx.save(); fanDisc(ctx, w * 0.42, spin, ac); ctx.restore();
        break;
      case 'psu':
        ctx.strokeStyle = fg; rr(ctx, x, y, w, h, 3); ctx.stroke();
        ctx.save(); ctx.translate(x + w * 0.38, 0); ctx.strokeStyle = ac;
        ctx.beginPath(); ctx.arc(0, 0, h * 0.36, 0, Math.PI * 2); ctx.stroke();
        for (i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-h * 0.3, i * h * 0.12); ctx.lineTo(h * 0.3, i * h * 0.12); ctx.stroke(); }
        ctx.restore();
        ctx.fillStyle = fg; ctx.fillRect(x + w * 0.74, y + h * 0.3, w * 0.14, h * 0.4);
        break;
      /* food: its own colours, outlined in the site's fg so it still sits on the page */
      case 'steak':
        ctx.fillStyle = '#b4413a'; ctx.strokeStyle = fg;
        ctx.beginPath(); ctx.ellipse(-4, 0, w * 0.42, h * 0.44, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#f3e7d8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(-4, 0, w * 0.32, h * 0.3, -0.15, 3.4, 5.4); ctx.stroke();
        ctx.lineWidth = 1.5; ctx.fillStyle = '#f3e7d8'; ctx.strokeStyle = fg;
        ctx.beginPath(); ctx.ellipse(w * 0.4, h * 0.05, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        break;
      case 'carrot':
        ctx.fillStyle = '#e07a2e'; ctx.strokeStyle = fg;
        ctx.beginPath(); ctx.moveTo(x + 14, y + 2); ctx.lineTo(x + w, 0); ctx.lineTo(x + 14, y + h - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#3f8f3a'; ctx.lineWidth = 2.5;
        for (i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + 14, i * 3); ctx.lineTo(x + 1, i * 8); ctx.stroke(); }
        break;
      case 'broccoli':
        ctx.fillStyle = '#9bbd6a'; ctx.strokeStyle = fg; ctx.fillRect(-5, 0, 10, h / 2); ctx.strokeRect(-5, 0, 10, h / 2);
        ctx.fillStyle = '#3f8f3a';
        [[-10, -6, 10], [9, -6, 10], [0, -13, 11], [0, -2, 9]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
        break;
      case 'fish':
        ctx.fillStyle = '#8aa0b0'; ctx.strokeStyle = fg;
        ctx.beginPath(); ctx.ellipse(-4, 0, w * 0.36, h * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.28, 0); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(-w * 0.26, -2, 2, 0, Math.PI * 2); ctx.fill();
        break;
      case 'choco':
        ctx.fillStyle = '#6b4128'; ctx.strokeStyle = fg; rr(ctx, x, y, w * 0.78, h, 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#4a2a19';
        for (i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + i * w * 0.78 / 5, y + 2); ctx.lineTo(x + i * w * 0.78 / 5, y + h - 2); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(x + 2, 0); ctx.lineTo(x + w * 0.78 - 2, 0); ctx.stroke();
        ctx.fillStyle = '#c9ccd1'; ctx.strokeStyle = fg; rr(ctx, x + w * 0.76, y - 1, w * 0.24, h + 2, 2); ctx.fill(); ctx.stroke();
        break;
      case 'gum':
        ctx.fillStyle = '#f2a7c3'; ctx.strokeStyle = fg; rr(ctx, x, y, w, h, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w * 0.3, y + 3, w * 0.4, h - 6);
        ctx.strokeStyle = '#d9779c';
        for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + w * (0.36 + i * 0.12), y + 4); ctx.lineTo(x + w * (0.36 + i * 0.12), y + h - 4); ctx.stroke(); }
        break;
      case 'donut':
        ctx.fillStyle = '#d9a35f'; ctx.strokeStyle = fg;
        ctx.beginPath(); ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2); ctx.arc(0, 0, w * 0.16, 0, Math.PI * 2, true); ctx.fill('evenodd'); ctx.stroke();
        ctx.fillStyle = '#e98fb0';
        ctx.beginPath(); ctx.arc(0, 0, w * 0.38, 0, Math.PI * 2); ctx.arc(0, 0, w * 0.2, 0, Math.PI * 2, true); ctx.fill('evenodd');
        var sp = ['#ffffff', '#6fb3d9', '#f2d14b'];
        for (i = 0; i < 9; i++) {
          var a = i * 0.7 + spin * 0.3, rd = w * (0.26 + (i % 3) * 0.04);
          ctx.fillStyle = sp[i % 3]; ctx.fillRect(Math.cos(a) * rd - 1.5, Math.sin(a) * rd - 1, 3, 2);
        }
        break;
      case 'sandwich':
        ctx.strokeStyle = fg;
        ctx.fillStyle = '#e3c08a'; rr(ctx, x, y, w, h * 0.34, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#5fae4c'; ctx.fillRect(x + 2, y + h * 0.34, w - 4, h * 0.12);
        ctx.fillStyle = '#d4513f'; ctx.fillRect(x + 4, y + h * 0.46, w - 8, h * 0.12);
        ctx.fillStyle = '#f2d14b'; ctx.fillRect(x + 2, y + h * 0.58, w - 4, h * 0.08);
        ctx.fillStyle = '#e3c08a'; rr(ctx, x, y + h * 0.66, w, h * 0.34, 5); ctx.fill(); ctx.stroke();
        break;
    }
  }

  /* the case: outline box, the mouth on its left wall [x, top, bottom], and
     where each part sits [kind, cx, cy, w, h, rot] (same order as NEED) */
  var LAYOUT = { box: [262, 20, 148, 290], mouth: [262, 214, 246],
    slots: [['cpu', 312, 86, 30, 30, 0], ['ram', 346, 88, 50, 12, Math.PI / 2], ['ram', 360, 88, 50, 12, Math.PI / 2],
            ['gpu', 326, 150, 96, 28, 0], ['ssd', 316, 194, 52, 12, 0], ['fan', 386, 62, 32, 32, 0], ['psu', 360, 274, 70, 40, 0]] };

  function mount(root) {
    var lang = pickLang(root), T = STR[lang];
    var L = LAYOUT;
    var canvas = makeCanvas(root, T.aria);
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> play <-> boot (a finished PC powering on) -> over
    var st = 'idle';
    var raf = 0, last = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var score, lives, builds, filled, items, flying, flash, spin, bootT, gap, speed, msg, msgT, shake;

    function reset() {
      score = 0; lives = LIVES; builds = 0; items = []; flying = []; flash = []; spin = 0; msg = ''; msgT = 0; shake = 0;
      newCase();
    }
    function newCase() { filled = NEED.map(function () { return false; }); speed = 62 * (1 + builds * 0.16); gap = 0.4; }
    function wanted() {
      var out = [];
      for (var i = 0; i < NEED.length; i++) if (!filled[i] && out.indexOf(NEED[i]) < 0) out.push(NEED[i]);
      // a part already riding the line does not need a second copy behind it
      return out.filter(function (k) {
        var onLine = items.filter(function (it) { return it.k === k; }).length;
        var free = NEED.filter(function (n, j) { return n === k && !filled[j]; }).length;
        return onLine < free;
      });
    }
    function spawn() {
      var need = wanted(), k;
      var foodShare = Math.min(0.62, 0.4 + builds * 0.05);
      if (!need.length || Math.random() < foodShare) {
        var pool = builds >= 1 ? EASY.concat(HARD, HARD) : EASY;
        k = pool[Math.floor(Math.random() * pool.length)];
      } else k = need[Math.floor(Math.random() * need.length)];
      var s = SIZE[k];
      items.push({ k: k, x: -s[0] / 2, y: 256 - s[1] / 2, w: s[0], h: s[1], rot: 0 });
    }
    function start() { reset(); st = 'play'; canvas.focus(); }

    function slotFor(k) {
      for (var i = 0; i < NEED.length; i++) if (NEED[i] === k && !filled[i]) return i;
      return -1;
    }
    function miss(x, y) {
      lives--; shake = 0.3; msg = T.miss; msgT = 0.9;
      flash.push({ x: x, y: y, t: 0 });
      if (lives <= 0) {
        st = 'over';
        if (score > hi) { hi = score; saveHi(hi); }
        announce(root, 'game over. ' + builds + ' built, score ' + score);
      }
    }
    // the thing reaches the case
    function enter(it) {
      items.splice(items.indexOf(it), 1);
      var si = isPart(it.k) ? slotFor(it.k) : -1;
      if (si >= 0) {
        filled[si] = 'moving';
        var s = L.slots[si];
        flying.push({ k: it.k, x0: it.x, y0: it.y, w0: it.w, h0: it.h, r0: it.rot, x1: s[1], y1: s[2], w1: s[3], h1: s[4], r1: s[5], t: 0, si: si, into: true });
        score += 10;
      } else {
        // food (or a spare part) goes in: it lands in the case, smokes, and is taken out
        flying.push({ k: it.k, x0: it.x, y0: it.y, w0: it.w, h0: it.h, r0: it.rot, x1: 330, y1: 236,
                      w1: it.w * 0.8, h1: it.h * 0.8, r1: 0.6, t: 0, bad: true, into: true });
        if (!isPart(it.k)) miss(it.x, it.y);
      }
    }
    function flick(it) {
      items.splice(items.indexOf(it), 1);
      var good = !isPart(it.k);
      flying.push({ k: it.k, x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot, vx: -60 - Math.random() * 60,
                    vy: -260, vr: (Math.random() < 0.5 ? -1 : 1) * 7, t: 0, off: true });
      if (good) score += 10; else miss(it.x, it.y);
    }
    function front() {
      // the undecided thing nearest to the case
      var b = null;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!b || it.x > b.x) b = it;
      }
      return b;
    }

    // dir > 0 lets the front thing in now (a small bonus the earlier it is), dir < 0 flicks it
    function act(dir) {
      if (st === 'idle' || st === 'over') return start();
      if (st !== 'play') return;
      var f = front();
      if (!f) return;
      if (dir > 0) { score += Math.max(0, Math.round((L.mouth[0] - f.x) / 40)); enter(f); } else flick(f);
    }

    function update(dt) {
      spin += dt * (st === 'boot' ? 18 : 3);
      if (msgT > 0) msgT -= dt;
      if (shake > 0) shake -= dt;
      for (var i = flash.length - 1; i >= 0; i--) { flash[i].t += dt; if (flash[i].t > 0.8) flash.splice(i, 1); }
      for (i = flying.length - 1; i >= 0; i--) {
        var f = flying[i];
        f.t += dt;
        if (f.off) {
          f.vy += 700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
          if (f.y > H + 80) flying.splice(i, 1);
        } else if (f.t >= (f.bad ? 1.1 : 0.32)) {
          flying.splice(i, 1);
          if (!f.bad) {
            filled[f.si] = true;
            if (filled.every(function (v) { return v === true; })) {
              builds++; score += 50 * builds; st = 'boot'; bootT = 0; items = [];
              msg = builds + T.built; msgT = 1.6;
              announce(root, builds + T.built);
            }
          }
        }
      }
      if (st === 'boot') {
        bootT += dt;
        if (bootT > 1.6) { st = 'play'; newCase(); }
        return;
      }
      if (st !== 'play') return;
      gap -= dt;
      if (gap <= 0) {
        spawn();
        gap = 1.75 / (1 + builds * 0.16) * (0.85 + Math.random() * 0.3);
      }
      for (i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        it.x += speed * dt;
        if (it.x + it.w / 2 > L.mouth[0]) enter(it);
        if (st !== 'play') return;
      }
    }

    /* ---- drawing ---- */
    function thing(k, x, y, w, h, rot) {
      ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
      drawThing(ctx, k, w, h, th, spin);
      ctx.restore();
    }
    function draw() {
      var sx = canvas.width / W, sy = canvas.height / H;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }
      if (shake > 0) ctx.translate((Math.random() - 0.5) * 6 * shake / 0.3, 0);
      drawBelt();
      drawCase();
      var i;
      for (i = 0; i < items.length; i++) { var it = items[i]; thing(it.k, it.x, it.y, it.w, it.h, it.rot); }
      for (i = 0; i < flying.length; i++) {
        var f = flying[i];
        if (f.off) { ctx.globalAlpha = Math.max(0, 1 - f.t * 1.2); thing(f.k, f.x, f.y, f.w, f.h, f.rot); ctx.globalAlpha = 1; continue; }
        var p = ease(Math.min(1, f.t / 0.32));
        if (f.bad && f.t > 0.7) ctx.globalAlpha = Math.max(0, 1 - (f.t - 0.7) / 0.4);
        thing(f.k, lerp(f.x0, f.x1, p), lerp(f.y0, f.y1, p), lerp(f.w0, f.w1, p), lerp(f.h0, f.h1, p), lerp(f.r0, f.r1, p));
        ctx.globalAlpha = 1;
        if (f.bad && f.t > 0.25) smoke(f.x1, f.y1 - 12, f.t);
      }
      for (i = 0; i < flash.length; i++) {
        var fl = flash[i];
        ctx.globalAlpha = Math.max(0, 1 - fl.t / 0.8);
        ctx.strokeStyle = th.accent; ctx.lineWidth = 3;
        var cx = L.mouth[0] - 12, cy = 214;
        ctx.beginPath(); ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9); ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      hud();
      if (st === 'idle') overlay(T.title, T.sub, T.beltKeys);
      else if (st === 'over') overlay(builds + T.pcs + '  ·  SCORE ' + score, 'HI ' + hi, '');
    }
    function smoke(x, y, t) {
      ctx.fillStyle = th.fg;
      for (var i = 0; i < 3; i++) {
        var a = (t - 0.25) * 1.6 - i * 0.18;
        if (a <= 0 || a > 1) continue;
        ctx.globalAlpha = 0.35 * (1 - a);
        ctx.beginPath(); ctx.arc(x + Math.sin(i * 2 + t * 3) * 6, y - a * 40, 6 + a * 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    function drawBelt() {
      var top = 258, ox = (spin * 20) % 16;
      ctx.strokeStyle = th.fg; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(4, top); ctx.lineTo(L.mouth[0], top); ctx.moveTo(4, top + 14); ctx.lineTo(L.mouth[0], top + 14); ctx.stroke();
      ctx.beginPath(); ctx.arc(4, top + 7, 7, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
      for (var x = 12 - ox + 16; x < L.mouth[0] - 4; x += 16) {
        ctx.beginPath(); ctx.arc(x, top + 7, 4, 0, Math.PI * 2); ctx.stroke();
      }
      // legs
      ctx.beginPath(); ctx.moveTo(30, top + 14); ctx.lineTo(30, 306); ctx.moveTo(230, top + 14); ctx.lineTo(230, 306); ctx.moveTo(0, 306); ctx.lineTo(L.mouth[0], 306); ctx.stroke();
    }
    function drawCase() {
      var b = L.box, on = st === 'boot';
      ctx.strokeStyle = th.fg; ctx.lineWidth = 2;
      rr(ctx, b[0], b[1], b[2], b[3], 6);
      ctx.stroke();
      // the mouth on the left wall, at belt height
      ctx.clearRect(b[0] - 2, L.mouth[1], 5, L.mouth[2] - L.mouth[1] + 26);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(b[0] - 2, L.mouth[1], 5, L.mouth[2] - L.mouth[1] + 26); }
      // the board and the PSU shroud
      ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
      rr(ctx, b[0] + 22, b[1] + 30, b[2] - 34, 196, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b[0] + 6, b[1] + 236); ctx.lineTo(b[0] + b[2] - 6, b[1] + 236); ctx.stroke();
      ctx.globalAlpha = 1;
      // power LED
      ctx.fillStyle = on ? th.accent : th.fg;
      ctx.globalAlpha = on ? (0.6 + 0.4 * Math.sin(bootT * 20)) : 0.25;
      ctx.beginPath();
      ctx.arc(b[0] + b[2] - 12, b[1] + 12, 4, 0, Math.PI * 2);
      ctx.fill(); ctx.globalAlpha = 1;
      for (var i = 0; i < L.slots.length; i++) {
        var s = L.slots[i];
        if (filled[i] === true) { thing(s[0], s[1], s[2], s[3], s[4], s[5]); continue; }
        ctx.save(); ctx.translate(s[1], s[2]); ctx.rotate(s[5]);
        ctx.strokeStyle = th.fg; ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.strokeRect(-s[3] / 2, -s[4] / 2, s[3], s[4]);
        ctx.setLineDash([]); ctx.restore(); ctx.globalAlpha = 1;
      }
    }
    function hud() {
      ctx.fillStyle = th.fg; ctx.font = font(13); ctx.textAlign = 'left';
      var hx = 10, hy = 20;
      ctx.fillText('SCORE ' + score, hx, hy);
      ctx.fillText('#' + (builds + 1), hx, hy + 18);
      // lives as little plugs
      for (var i = 0; i < LIVES; i++) {
        ctx.globalAlpha = i < lives ? 1 : 0.2;
        ctx.fillStyle = th.accent; ctx.fillRect(hx + i * 14, hy + 28, 9, 9);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg; ctx.textAlign = 'left';
      ctx.fillText('HI ' + hi, hx + 120, hy);
      if (msgT > 0 && st !== 'idle' && st !== 'over') {
        ctx.globalAlpha = Math.min(1, msgT * 2);
        ctx.font = font(18); ctx.textAlign = 'center'; ctx.fillStyle = msg === T.miss ? th.fg : th.accent;
        ctx.fillText(msg, 130, 120);
        ctx.globalAlpha = 1;
      }
      if (st === 'play' && builds === 0 && score < 30) {
        ctx.font = font(11); ctx.textAlign = 'center'; ctx.globalAlpha = 0.6; ctx.fillStyle = th.fg;
        ctx.fillText(T.beltTap, 130, 160);
        ctx.globalAlpha = 1;
      }
    }
    function overlay(title, sub, hint) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.82;
      ctx.fillRect(0, H / 2 - 78, W, 156);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.font = font(22);
      ctx.fillText(title, W / 2, H / 2 - 38);
      if (sub) { ctx.font = font(13); ctx.fillText(sub, W / 2, H / 2 - 14); }
      if (hint) { ctx.font = font(12); ctx.globalAlpha = 0.7; ctx.fillText(hint, W / 2, H / 2 + 8); ctx.globalAlpha = 1; }
      ctx.fillStyle = th.accent;
      drawPlay(ctx, W / 2, H / 2 + 44, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      if (st === 'play' || st === 'boot' || flying.length) update(dt);
      idleT += dt;
      if (st === 'play' || st === 'boot' || flying.length || st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw();
      }
      raf = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      e.preventDefault();
      canvas.focus();
      var r = canvas.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width * W;
      act(px > W / 2 ? 1 : -1);
    }
    function onKey(e) {
      if (document.activeElement !== canvas) return;
      var c = e.code;
      if (c === 'ArrowRight' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowUp' || c === 'Space' || c === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (st === 'idle' || st === 'over') return act(0);
        if (c === 'ArrowRight' || c === 'ArrowDown' || c === 'Enter') act(1);
        else act(-1);
      }
    }
    canvas.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    reset();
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
