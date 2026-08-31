/* =============================================================================
   Soumen Sinha — interaction layer
   Vanilla JS, no dependencies. Everything degrades gracefully.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;
  var TAU = Math.PI * 2;

  /* ---------------------------------------------------------------------
     Theme  (initial value is applied inline in <head> to avoid a flash)
     ------------------------------------------------------------------ */
  function initTheme() {
    var btn = document.getElementById("themeToggle");
    if (!btn) return;

    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      document.body.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
      btn.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
      window.dispatchEvent(new CustomEvent("themechange"));
    });
  }

  /* ---------------------------------------------------------------------
     Background flow field
     Particles drift along a slowly evolving noise field and leave faint
     trails. Trails fade via destination-out so the canvas stays transparent.
     ------------------------------------------------------------------ */
  function initField() {
    var canvas = document.getElementById("bg-field");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var w = 0, h = 0, dpr = 1;
    var particles = [];
    var ink = "12, 13, 15";
    var alpha = 0.16;
    var t = 0;
    var rafId = null;
    var pointer = { x: -9999, y: -9999, active: false };

    /* --- cheap 2D value noise ------------------------------------- */
    function hash(i, j) {
      var n = (i * 374761393 + j * 668265263) | 0;
      n = (n ^ (n >> 13)) * 1274126177;
      return ((n ^ (n >> 16)) >>> 0) / 4294967295;
    }
    function smooth(x) { return x * x * (3 - 2 * x); }
    function noise2(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y);
      var xf = x - xi, yf = y - yi;
      var u = smooth(xf), v = smooth(yf);
      var a = hash(xi, yi), b = hash(xi + 1, yi);
      var c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    }

    function fieldAngle(x, y) {
      var a = noise2(x * 0.0018 + t, y * 0.0018 - t * 0.35);
      var b = noise2(x * 0.0052 - t * 0.6, y * 0.0052 + t * 0.4);
      return (a * 0.75 + b * 0.25) * TAU * 2.2;
    }

    function readPalette() {
      var cs = getComputedStyle(root);
      ink = (cs.getPropertyValue("--field") || "12, 13, 15").trim();
      alpha = parseFloat(cs.getPropertyValue("--field-alpha")) || 0.16;
    }

    function spawn(p) {
      p.x = Math.random() * w;
      p.y = Math.random() * h;
      p.px = p.x;
      p.py = p.y;
      p.life = 60 + Math.random() * 240;
      p.speed = 0.35 + Math.random() * 0.75;
    }

    function seed() {
      var target = Math.round((w * h) / 3400);
      target = Math.max(90, Math.min(w < 700 ? 200 : 520, target));
      particles = [];
      for (var i = 0; i < target; i++) {
        var p = {};
        spawn(p);
        p.life = Math.random() * 300;
        particles.push(p);
      }
    }

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      seed();
    }

    function frame() {
      // fade the previous frame's trails without filling the canvas
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.055)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";

      ctx.lineWidth = 1;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(" + ink + "," + alpha + ")";
      ctx.beginPath();

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var ang = fieldAngle(p.x, p.y);

        if (pointer.active) {
          var dx = p.x - pointer.x, dy = p.y - pointer.y;
          var d2 = dx * dx + dy * dy;
          if (d2 < 46000) {
            // gentle swirl around the cursor
            ang += Math.atan2(dy, dx) * 0.55 * (1 - d2 / 46000);
          }
        }

        p.px = p.x;
        p.py = p.y;
        p.x += Math.cos(ang) * p.speed;
        p.y += Math.sin(ang) * p.speed;
        p.life--;

        if (p.life <= 0 || p.x < -40 || p.x > w + 40 || p.y < -40 || p.y > h + 40) {
          spawn(p);
          continue;
        }

        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
      }

      ctx.stroke();
      t += 0.00035;
      rafId = window.requestAnimationFrame(frame);
    }

    function drawStatic() {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(" + ink + "," + (alpha * 1.2) + ")";
      ctx.beginPath();
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        for (var s = 0; s < 26; s++) {
          var ang = fieldAngle(p.x, p.y);
          ctx.moveTo(p.x, p.y);
          p.x += Math.cos(ang) * 1.6;
          p.y += Math.sin(ang) * 1.6;
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    readPalette();
    resize();
    canvas.classList.add("is-ready");

    window.addEventListener("themechange", function () {
      readPalette();
      ctx.clearRect(0, 0, w, h);
      if (reduceMotion) drawStatic();
    });

    if (reduceMotion) { drawStatic(); return; }

    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 200);
    });

    window.addEventListener("mousemove", function (e) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }, { passive: true });
    window.addEventListener("mouseout", function () { pointer.active = false; });

    function start() { if (!rafId) rafId = window.requestAnimationFrame(frame); }
    function stop() { if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; } }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else start();
    });

    start();
  }

  /* ---------------------------------------------------------------------
     Typing line
     ------------------------------------------------------------------ */
  function initTyping() {
    var el = document.querySelector("[data-typing]");
    if (!el) return;

    var phrases;
    try { phrases = JSON.parse(el.getAttribute("data-typing")); } catch (e) { return; }
    if (!phrases || !phrases.length) return;

    var text = document.createElement("span");
    var caret = document.createElement("span");
    caret.className = "caret";
    el.textContent = "";
    el.appendChild(text);
    el.appendChild(caret);

    if (reduceMotion) { text.textContent = phrases[0]; return; }

    var i = 0, j = 0, deleting = false;

    (function tick() {
      var phrase = phrases[i];
      j += deleting ? -1 : 1;
      text.textContent = phrase.slice(0, j);

      var delay = deleting ? 26 : 55;
      if (!deleting && j === phrase.length) { deleting = true; delay = 2100; }
      else if (deleting && j === 0) { deleting = false; i = (i + 1) % phrases.length; delay = 320; }

      setTimeout(tick, delay);
    })();
  }

  /* ---------------------------------------------------------------------
     Scroll reveal
     ------------------------------------------------------------------ */
  function initReveal() {
    var targets = document.querySelectorAll("[data-reveal], [data-reveal-stagger]");

    if (reduceMotion || !("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(targets, function (el) { el.classList.add("is-in"); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });

    Array.prototype.forEach.call(targets, function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------------
     Scroll progress, sticky masthead, back-to-top
     ------------------------------------------------------------------ */
  function initScrollChrome() {
    var bar = document.querySelector(".scroll-progress");
    var masthead = document.querySelector(".masthead");
    var toTop = document.querySelector(".to-top");
    var ticking = false;

    function update() {
      var y = window.pageYOffset || root.scrollTop;
      var max = root.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
      if (masthead) masthead.classList.toggle("is-stuck", y > 8);
      if (toTop) toTop.classList.toggle("is-visible", y > 500);
      ticking = false;
    }

    window.addEventListener("scroll", function () {
      if (!ticking) { window.requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();

    if (toTop) {
      toTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      });
    }
  }

  /* ---------------------------------------------------------------------
     Nav scroll-spy
     ------------------------------------------------------------------ */
  function initNavSpy() {
    var items = document.querySelectorAll(".greedy-nav .masthead__menu-item");
    if (!items.length || !("IntersectionObserver" in window)) return;

    var map = {};
    Array.prototype.forEach.call(items, function (li) {
      var a = li.querySelector("a");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      var hash = href.indexOf("#") > -1 ? href.slice(href.indexOf("#") + 1) : null;
      if (hash) map[hash] = li;
    });

    var sections = Object.keys(map)
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);
    if (!sections.length) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Array.prototype.forEach.call(items, function (li) { li.classList.remove("is-active"); });
        var li = map[entry.target.id];
        if (li) li.classList.add("is-active");
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });

    sections.forEach(function (s) { io.observe(s); });
  }

  /* ---------------------------------------------------------------------
     News year filter
     ------------------------------------------------------------------ */
  function initNewsFilter() {
    var bar = document.querySelector(".news__filters");
    if (!bar) return;

    var buttons = bar.querySelectorAll(".filter");
    var groups = document.querySelectorAll(".timeline__group");

    bar.addEventListener("click", function (e) {
      var btn = e.target.closest(".filter");
      if (!btn) return;
      var year = btn.getAttribute("data-year");
      Array.prototype.forEach.call(buttons, function (b) { b.classList.toggle("is-active", b === btn); });
      Array.prototype.forEach.call(groups, function (g) {
        g.hidden = !(year === "all" || g.getAttribute("data-year") === year);
      });
    });
  }

  /* ---------------------------------------------------------------------
     Avatar lightbox
     ------------------------------------------------------------------ */
  function initLightbox() {
    var avatar = document.querySelector(".author__avatar img");
    if (!avatar) return;

    var box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.innerHTML = '<span class="close" role="button" aria-label="Close">&times;</span><img alt="Profile photo">';
    document.body.appendChild(box);

    var img = box.querySelector("img");

    function open(e) {
      e.preventDefault();
      img.src = avatar.src;
      box.classList.add("is-open");
      document.body.style.overflow = "hidden";
    }
    function close() {
      box.classList.remove("is-open");
      document.body.style.overflow = "";
    }

    avatar.addEventListener("click", open);
    var link = avatar.closest("a");
    if (link) link.addEventListener("click", open);

    box.addEventListener("click", function (e) {
      if (e.target === box || e.target.classList.contains("close")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && box.classList.contains("is-open")) close();
    });
  }

  /* ------------------------------------------------------------------ */
  function boot() {
    initTheme();
    initField();
    initTyping();
    initReveal();
    initScrollChrome();
    initNavSpy();
    initNewsFilter();
    initLightbox();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
