/* Code&Créa — vidéo pilotée par le scroll (séquence d'images sur canvas, technique Apple)
   Images : assets/frames/v2/desktop (301, 12 i/s) et assets/frames/v2/mobile (200, 8 i/s).
   Nouveau dossier à chaque nouvelle vidéo (v3, v4…) : les navigateurs gardent assets/ 7 jours en cache.
   Fluidité : la lecture suit le scroll avec un amorti, et entre deux images
   la suivante est fondue par-dessus (pas d'effet « saccadé »). */
(function () {
  "use strict";
  var section = document.querySelector("[data-scrolly]");
  if (!section) return;

  var canvas = section.querySelector("canvas");
  var ctx = canvas.getContext("2d", { alpha: false });
  var texts = section.querySelectorAll("[data-from]");
  var bar = section.querySelector(".scrolly-progress span");
  var mobile = window.matchMedia("(max-width: 760px)").matches;

  var cfg = mobile ? { dir: "assets/frames/v2/mobile/", count: 200 } : { dir: "assets/frames/v2/desktop/", count: 301 };
  var frames = new Array(cfg.count);
  var started = false;
  var shown = 0;        // position affichée (en images, fractionnaire), amortie
  var wanted = 0;       // position demandée par le scroll
  var lastDrawn = -1;   // dernière position réellement dessinée
  var running = false;

  function src(i) { return cfg.dir + "f" + String(i + 1).padStart(3, "0") + ".webp"; }

  function load(i) {
    if (frames[i]) return;
    var img = new Image();
    img.decoding = "async";
    img.src = src(i);
    frames[i] = img;
    // decode() prépare l'image hors écran : pas de saccade la première fois qu'elle s'affiche
    var ready = function () { img.ready = true; if (lastDrawn < 0) kick(); };
    if (img.decode) img.decode().then(ready, function () { img.onload = ready; });
    else img.onload = ready;
  }

  // Chargement progressif : 1 image sur 8, puis sur 4, sur 2, puis toutes
  function loadAll() {
    if (started) return; started = true;
    [8, 4, 2, 1].forEach(function (step, pass) {
      setTimeout(function () { for (var i = 0; i < cfg.count; i += step) load(i); }, pass * 200);
    });
  }

  function nearestReady(i) {
    for (var d = 0; d < cfg.count; d++) {
      if (frames[i - d] && frames[i - d].ready) return frames[i - d];
      if (frames[i + d] && frames[i + d].ready) return frames[i + d];
    }
    return null;
  }

  function cover(img, alpha) {
    var cw = canvas.width, ch = canvas.height, iw = img.naturalWidth, ih = img.naturalHeight;
    var s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  function draw(pos) {
    var i = Math.floor(pos), frac = pos - i;
    var a = nearestReady(i);
    if (!a) return;
    cover(a, 1);
    // Fondu vers l'image suivante si elle est prête
    var b = frames[i + 1];
    if (frac > 0.02 && b && b.ready) cover(b, frac);
    ctx.globalAlpha = 1;
    lastDrawn = pos;
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.imageSmoothingQuality = "high";
    lastDrawn = -1; kick();
  }

  function progress() {
    var r = section.getBoundingClientRect();
    var total = section.offsetHeight - window.innerHeight;
    return Math.min(Math.max(-r.top / total, 0), 1);
  }

  function readScroll() {
    var p = progress();
    wanted = p * (cfg.count - 1);
    if (bar) bar.style.transform = "scaleX(" + p + ")";
    texts.forEach(function (t) {
      var on = p >= parseFloat(t.getAttribute("data-from")) && p <= parseFloat(t.getAttribute("data-to"));
      t.classList.toggle("on", on);
    });
  }

  // Boucle d'animation : ne tourne que tant que l'image n'a pas rattrapé le scroll
  function tick() {
    var diff = wanted - shown;
    shown = Math.abs(diff) < 0.01 ? wanted : shown + diff * 0.18;
    if (Math.abs(shown - lastDrawn) > 0.005 || lastDrawn < 0) draw(shown);
    if (shown !== wanted || lastDrawn < 0) requestAnimationFrame(tick);
    else running = false;
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(tick); } }

  window.addEventListener("scroll", function () { readScroll(); kick(); }, { passive: true });
  window.addEventListener("resize", resize);

  load(0);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en, obs) {
      if (en[0].isIntersecting) { loadAll(); obs.disconnect(); }
    }, { rootMargin: "150% 0px" }).observe(section);
  } else { loadAll(); }
  readScroll();
  shown = wanted;
  resize();
})();
