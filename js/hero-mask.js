(function () {
  var cleanup = null;

  function destroyPrevious() {
    if (cleanup) { cleanup(); cleanup = null; }
  }

  function initHeroMask() {
    var hero = document.querySelector('.hero-section');
    var canvas = document.querySelector('.hero-section canvas');
    if (!hero || !canvas) { destroyPrevious(); return; }

    var canHover = window.matchMedia('(hover: hover)').matches;
    if (!canHover) { canvas.style.display = 'none'; return; }

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    destroyPrevious();

    var MASK = '252, 250, 248';
    var R_START = 8, R_END = 128, R_VARY = 0.45, LIFETIME = 520;
    var STAMP_STEP = 12, MAX_STAMPS = 160;
    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0, stamps = [], lastX = null, lastY = null, running = false;

    function resize() {
      var rect = hero.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = Math.round(w * DPR);
      canvas.height = Math.round(h * DPR);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgb(' + MASK + ')';
      ctx.fillRect(0, 0, w, h);
    }
    resize();
    window.addEventListener('resize', resize);

    function addStamp(x, y) {
      if (stamps.length >= MAX_STAMPS) stamps.shift();
      stamps.push({ x: x, y: y, born: performance.now(), seed: Math.random() * Math.PI * 2, rmax: R_END * (1 - R_VARY + Math.random() * R_VARY) });
    }

    function stampAlong(x, y) {
      if (lastX === null) { addStamp(x, y); }
      else {
        var dx = x - lastX, dy = y - lastY, dist = Math.hypot(dx, dy);
        var steps = Math.max(1, Math.ceil(dist / STAMP_STEP));
        for (var i = 1; i <= steps; i++) addStamp(lastX + (dx * i) / steps, lastY + (dy * i) / steps);
      }
      lastX = x; lastY = y;
    }

    function carveInk(x, y, r, alpha, seed) {
      var g = ctx.createRadialGradient(x, y, r * 0.25, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,' + 0.95 * alpha + ')');
      g.addColorStop(0.55, 'rgba(0,0,0,' + 0.88 * alpha + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      var segs = 32;
      for (var i = 0; i <= segs; i++) {
        var a = (i / segs) * Math.PI * 2;
        var wob = 0.78 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 7 + seed * 2.1) + 0.05 * Math.sin(a * 13 + seed * 0.7);
        var rr = r * wob;
        var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }

    function loop() {
      var now = performance.now();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgb(' + MASK + ')';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-out';
      for (var i = stamps.length - 1; i >= 0; i--) {
        var t = (now - stamps[i].born) / LIFETIME;
        if (t >= 1) { stamps.splice(i, 1); continue; }
        var ease = 1 - Math.pow(1 - t, 3);
        var r = R_START + (stamps[i].rmax - R_START) * ease;
        var alpha = 1 - t * t;
        carveInk(stamps[i].x, stamps[i].y, r, alpha, stamps[i].seed);
      }
      if (stamps.length) requestAnimationFrame(loop); else running = false;
    }

    function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

    function onEnter(e) { var rect = hero.getBoundingClientRect(); lastX = e.clientX - rect.left; lastY = e.clientY - rect.top; stampAlong(lastX, lastY); start(); }
    function onMove(e) { var rect = hero.getBoundingClientRect(); stampAlong(e.clientX - rect.left, e.clientY - rect.top); start(); }
    function onLeave() { lastX = null; lastY = null; }

    hero.addEventListener('mouseenter', onEnter);
    hero.addEventListener('mousemove', onMove);
    hero.addEventListener('mouseleave', onLeave);

    cleanup = function () {
      hero.removeEventListener('mouseenter', onEnter);
      hero.removeEventListener('mousemove', onMove);
      hero.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', resize);
    };
  }

  // Monkey-patch history API to catch Docusaurus SPA navigation
  var _push = history.pushState;
  var _replace = history.replaceState;
  history.pushState = function () { _push.apply(this, arguments); requestAnimationFrame(initHeroMask); };
  history.replaceState = function () { _replace.apply(this, arguments); requestAnimationFrame(initHeroMask); };
  window.addEventListener('popstate', function () { requestAnimationFrame(initHeroMask); });

  // Initial load — keep checking via rAF until hero-section appears
  function waitForHero() {
    if (document.querySelector('.hero-section canvas')) {
      initHeroMask();
    } else {
      requestAnimationFrame(waitForHero);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { requestAnimationFrame(waitForHero); });
  } else {
    requestAnimationFrame(waitForHero);
  }
})();
