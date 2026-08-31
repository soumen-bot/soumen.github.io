/* =============================================================================
   Soumen Sinha — interaction & animation layer
   Vanilla JS, no dependencies. Everything degrades gracefully.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* ---------------------------------------------------------------------
     Theme toggle  (initial theme is applied inline in <head> to avoid FOUC)
     ------------------------------------------------------------------ */
  function initTheme() {
    var btn = document.getElementById("themeToggle");
    if (!btn) return;

    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      document.body.setAttribute("data-theme", next); // legacy selectors
      try { localStorage.setItem("theme", next); } catch (e) {}
      btn.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
      window.dispatchEvent(new CustomEvent("themechange", { detail: { theme: next } }));
    });
  }

  /* ---------------------------------------------------------------------
     Scroll progress bar + sticky masthead state + back-to-top
     ------------------------------------------------------------------ */
  function initScrollChrome() {
    var bar = document.querySelector(".scroll-progress");
    var masthead = document.querySelector(".masthead");
    var toTop = document.querySelector(".to-top");
    var ticking = false;

    function update() {
      var y = window.pageYOffset || root.scrollTop;
      var max = document.documentElement.scrollHeight - window.innerHeight;

      if (bar) bar.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
      if (masthead) masthead.classList.toggle("is-stuck", y > 8);
      if (toTop) toTop.classList.toggle("is-visible", y > 420);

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
     Scroll reveal
     ------------------------------------------------------------------ */
  function initReveal() {
    var targets = document.querySelectorAll("[data-reveal], [data-reveal-stagger], .timeline");

    if (reduceMotion || !("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(targets, function (el) {
        el.classList.add("is-in");
        if (el.classList.contains("timeline")) el.classList.add("is-visible");
      });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        if (entry.target.classList.contains("timeline")) {
          entry.target.classList.add("is-visible");
        }
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

    Array.prototype.forEach.call(targets, function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------------
     Typing effect for the hero role line
     ------------------------------------------------------------------ */
  function initTyping() {
    var el = document.querySelector("[data-typing]");
    if (!el) return;

    var phrases;
    try { phrases = JSON.parse(el.getAttribute("data-typing")); } catch (e) { return; }
    if (!phrases || !phrases.length) return;

    var textNode = document.createElement("span");
    var caret = document.createElement("span");
    caret.className = "caret";
    el.textContent = "";
    el.appendChild(textNode);
    el.appendChild(caret);

    if (reduceMotion) { textNode.textContent = phrases[0]; return; }

    var i = 0, j = 0, deleting = false;

    (function tick() {
      var phrase = phrases[i];
      j += deleting ? -1 : 1;
      textNode.textContent = phrase.slice(0, j);

      var delay = deleting ? 32 : 62;
      if (!deleting && j === phrase.length) { deleting = true; delay = 1900; }
      else if (deleting && j === 0) { deleting = false; i = (i + 1) % phrases.length; delay = 380; }

      setTimeout(tick, delay);
    })();
  }

  /* ---------------------------------------------------------------------
     Hero neural-network canvas
     ------------------------------------------------------------------ */
  function initNetwork() {
    var canvas = document.getElementById("heroCanvas");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var nodes = [];
    var w = 0, h = 0, dpr = 1;
    var pointer = { x: -9999, y: -9999 };
    var running = true;
    var rafId = null;
    var palette = readPalette();

    function readPalette() {
      var cs = getComputedStyle(document.documentElement);
      var dark = root.getAttribute("data-theme") === "dark";
      return {
        node: (cs.getPropertyValue("--accent") || "#4f46e5").trim(),
        link: (cs.getPropertyValue("--accent-2") || "#06b6d4").trim(),
        nodeAlpha: dark ? 0.75 : 0.55,
        linkAlpha: dark ? 0.3 : 0.22
      };
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    }

    function seed() {
      var density = Math.round((w * h) / 15000);
      var count = Math.max(18, Math.min(58, density));
      nodes = [];
      for (var i = 0; i < count; i++) {
        nodes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.28,
          vy: (Math.random() - 0.5) * 0.28,
          r: Math.random() * 1.7 + 1
        });
      }
    }

    function hexToRgb(hex) {
      var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
      if (!m) return "99, 102, 241";
      return parseInt(m[1], 16) + ", " + parseInt(m[2], 16) + ", " + parseInt(m[3], 16);
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);

      var nodeRgb = hexToRgb(palette.node);
      var linkRgb = hexToRgb(palette.link);
      var maxDist = Math.min(150, Math.max(90, w / 8));

      for (var i = 0; i < nodes.length; i++) {
        var a = nodes[i];

        for (var k = i + 1; k < nodes.length; k++) {
          var b = nodes[k];
          var dx = a.x - b.x, dy = a.y - b.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < maxDist) {
            ctx.strokeStyle = "rgba(" + linkRgb + "," + (palette.linkAlpha * (1 - d / maxDist)).toFixed(3) + ")";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // link to pointer
        var pdx = a.x - pointer.x, pdy = a.y - pointer.y;
        var pd = Math.sqrt(pdx * pdx + pdy * pdy);
        if (pd < 170) {
          ctx.strokeStyle = "rgba(" + nodeRgb + "," + (0.4 * (1 - pd / 170)).toFixed(3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }

        ctx.fillStyle = "rgba(" + nodeRgb + "," + palette.nodeAlpha + ")";
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function step() {
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = w + 20; else if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20; else if (n.y > h + 20) n.y = -20;
      }
      draw();
      rafId = window.requestAnimationFrame(step);
    }

    resize();

    if (reduceMotion) { draw(); return; }

    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 180);
    });

    canvas.parentElement.addEventListener("mousemove", function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    });
    canvas.parentElement.addEventListener("mouseleave", function () {
      pointer.x = pointer.y = -9999;
    });

    window.addEventListener("themechange", function () { palette = readPalette(); });

    function start() { if (!rafId) rafId = window.requestAnimationFrame(step); }
    function stop() { if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; } }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else if (running) start();
    });

    // pause when the hero scrolls out of view
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        running = entries[0].isIntersecting;
        if (running && !document.hidden) start(); else stop();
      }, { threshold: 0 }).observe(canvas);
    }

    start();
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
      Array.prototype.forEach.call(buttons, function (b) {
        b.classList.toggle("is-active", b === btn);
      });
      Array.prototype.forEach.call(groups, function (g) {
        g.hidden = !(year === "all" || g.getAttribute("data-year") === year);
      });
    });
  }

  /* ---------------------------------------------------------------------
     Active nav link based on the section in view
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
    initScrollChrome();
    initReveal();
    initTyping();
    initNetwork();
    initNewsFilter();
    initNavSpy();
    initLightbox();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
