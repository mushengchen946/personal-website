(() => {
  const header = document.querySelector(".site-header");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const wideScreen = window.matchMedia("(min-width: 901px)");
  let scrollFrame = 0;

  function updateScroll() {
    scrollFrame = 0;
    const range = document.documentElement.scrollHeight - window.innerHeight;
    header.classList.toggle("is-scrolled", window.scrollY > 10);
    header.style.setProperty("--scroll-progress", range > 0 ? Math.min(1, window.scrollY / range) : 0);
  }

  function queueScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }

  function measureHeader() {
    document.documentElement.style.setProperty("--header-height", header.offsetHeight + "px");
    queueScroll();
  }

  window.addEventListener("scroll", queueScroll, { passive: true });
  window.addEventListener("resize", measureHeader, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(measureHeader).observe(header);
  measureHeader();

  const navigation = [...document.querySelectorAll(".nav a")];
  const sections = navigation.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
  document.querySelectorAll(".language-switch a").forEach(link => {
    const preserveSection = () => {
      const active = navigation.find(item => item.hasAttribute("aria-current"));
      link.hash = window.location.hash || (active ? active.hash : "");
    };
    link.addEventListener("focus", preserveSection);
    link.addEventListener("pointerenter", preserveSection);
    link.addEventListener("click", preserveSection);
  });
  if ("IntersectionObserver" in window) {
    const visible = new Set();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target));
      const active = sections.find(section => visible.has(section));
      navigation.forEach(link => {
        if (active && link.hash === "#" + active.id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-20% 0px -40% 0px" });
    sections.forEach(section => observer.observe(section));
  }

  function createTrail() {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return () => {};
    canvas.className = "pointer-trail";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    let points = [];
    let frame = 0;
    let width = 0;
    let height = 0;
    const lifetime = 210;
    const maxLength = 84;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      points = [];
    }

    function draw(now) {
      frame = 0;
      const head = points[points.length - 1];
      points = points.filter(point => now - point.time < lifetime && head.distance - point.distance < maxLength);
      context.clearRect(0, 0, width, height);
      context.lineCap = "round";
      context.strokeStyle = "#0b9998";
      for (let i = 1; i < points.length; i += 1) {
        const previous = points[i - 1];
        const current = points[i];
        const life = 1 - Math.max(0, now - current.time) / lifetime;
        const taper = 1 - (head.distance - current.distance) / maxLength;
        const strength = life * taper;
        const start = i > 1 ? {
          x: (points[i - 2].x + previous.x) / 2,
          y: (points[i - 2].y + previous.y) / 2
        } : previous;
        const end = i === points.length - 1 ? current : {
          x: (previous.x + current.x) / 2,
          y: (previous.y + current.y) / 2
        };

        context.beginPath();
        context.moveTo(start.x, start.y);
        context.quadraticCurveTo(previous.x, previous.y, end.x, end.y);
        context.lineWidth = 0.4 + 1.8 * strength;
        context.globalAlpha = 0.68 * strength;
        context.stroke();
      }
      if (points.length) frame = requestAnimationFrame(draw);
    }

    function move(event) {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      if (event.buttons || event.target.closest?.("a, button, p, #publications, .site-header")) {
        if (points.length) clear();
        return;
      }
      const now = performance.now();
      const last = points[points.length - 1];
      const x = event.clientX;
      const y = event.clientY;
      const gap = last ? Math.hypot(x - last.x, y - last.y) : 0;
      if (!last || now - last.time > 90 || gap > 150) {
        points = [{ x, y, time: now, distance: 0 }];
      } else {
        if (gap < 2) return;
        // Short segments preserve the taper even during a quick sweep.
        const steps = Math.ceil(gap / 5);
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          points.push({
            x: last.x + (x - last.x) * t,
            y: last.y + (y - last.y) * t,
            time: last.time + (now - last.time) * t,
            distance: last.distance + gap * t
          });
        }
      }
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      points = [];
      context.clearRect(0, 0, width, height);
    }

    function leave(event) {
      if (!event.relatedTarget) clear();
    }

    resize();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", clear);
    window.addEventListener("scroll", clear, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("blur", clear);
    document.addEventListener("pointerout", leave);
    document.addEventListener("visibilitychange", clear);
    return () => {
      clear();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", clear);
      window.removeEventListener("scroll", clear);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", clear);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("visibilitychange", clear);
      canvas.remove();
    };
  }

  function createNetwork() {
    const hero = document.querySelector(".hero");
    if (!hero || !("ResizeObserver" in window) || !("IntersectionObserver" in window)) return () => {};
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return () => {};
    canvas.className = "hero-network";
    canvas.setAttribute("aria-hidden", "true");
    hero.prepend(canvas);
    const paths = [
      [[0.5, 0.13], [0.7, 0.13], [0.84, 0.3], [0.84, 0.68], [1, 0.87]],
      [[0.53, 0.98], [0.68, 0.79], [0.91, 0.79], [1, 0.68]],
      [[0.79, 0], [0.79, 0.15], [1, 0.4]],
      [[0.4, 0.56], [0.54, 0.74], [0.54, 1]]
    ];
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastTime = 0;
    let visible = false;

    function resize() {
      width = hero.clientWidth;
      height = hero.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function draw(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      if (now - lastTime >= 32) {
        lastTime = now;
        context.clearRect(0, 0, width, height);
        paths.forEach((points, index) => {
          context.beginPath();
          points.forEach(([x, y], pointIndex) => {
            if (pointIndex === 0) context.moveTo(x * width, y * height);
            else context.lineTo(x * width, y * height);
          });
          context.lineWidth = 1;
          context.setLineDash([]);
          context.strokeStyle = index % 2 ? "rgba(203, 75, 70, 0.13)" : "rgba(8, 126, 130, 0.15)";
          context.stroke();
          context.setLineDash([42, 440]);
          context.lineDashOffset = -now * 0.045 + index * 120;
          context.strokeStyle = index % 2 ? "rgba(203, 75, 70, 0.55)" : "rgba(8, 126, 130, 0.6)";
          context.stroke();
        });
      }
      frame = requestAnimationFrame(draw);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    }

    const intersection = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    });
    const size = new ResizeObserver(resize);
    size.observe(hero);
    intersection.observe(hero);
    document.addEventListener("visibilitychange", sync);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.remove();
    };
  }

  function createReveals() {
    if (!("IntersectionObserver" in window)) return () => {};
    const elements = [...document.querySelectorAll(".hero-copy > *, .portrait-wrap, .section-heading, .intro-grid > *, .focus-card, .metrics > div, .year-block, .timeline article, .contact > *")];
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove("motion-pending");
        entry.target.classList.add("motion-visible");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -20px 0px", threshold: 0.06 });
    elements.forEach((element, index) => {
      element.style.setProperty("--reveal-delay", index % 3 * 65 + "ms");
      element.classList.add("motion-pending");
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
      elements.forEach(element => {
        element.classList.remove("motion-pending", "motion-visible");
        element.style.removeProperty("--reveal-delay");
      });
    };
  }

  let stopTrail = null;
  let stopNetwork = null;
  let stopReveals = null;
  function syncEffects() {
    const motion = !reducedMotion.matches;
    const pointer = motion && finePointer.matches;
    const network = pointer && wideScreen.matches;
    if (!pointer && stopTrail) { stopTrail(); stopTrail = null; }
    if (pointer && !stopTrail) stopTrail = createTrail();
    if (!network && stopNetwork) { stopNetwork(); stopNetwork = null; }
    if (network && !stopNetwork) stopNetwork = createNetwork();
    if (!motion && stopReveals) { stopReveals(); stopReveals = null; }
    if (motion && !stopReveals) stopReveals = createReveals();
  }

  [reducedMotion, finePointer, wideScreen].forEach(query => query.addEventListener("change", syncEffects));
  syncEffects();
})();
