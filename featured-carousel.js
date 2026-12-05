{
  const carousel = document.querySelector(".featured-carousel");
  const controls = carousel.querySelector(".featured-controls");
  const rotation = carousel.querySelector(".featured-rotation");
  const { projects } = window.portfolio;
  const picks = [
    "navee-ut5", "t33", "syinix", "transsion",
    "navee", "china-resources-tower", "t33-exhibition", "t33-wayfinding"
  ];
  const featured = picks.map((id) => projects.find((project) => project.id === id));
  const rotationInterval = 3000;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let inView = false;
  let paused = reducedMotion.matches;
  let restartWithFocus = false;
  let active = 0;
  let requested = 0;
  let switching = false;
  let timer;

  const slides = featured.map((project, index) => {
    const link = document.createElement("a");
    link.className = "featured-slide";
    link.href = "#project/" + project.id;
    link.setAttribute("aria-label", "查看 " + project.chinese);
    link.hidden = index !== 0;
    const image = document.createElement("img");
    image.src = project.featuredCover ?? project.cover;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    link.append(image);
    carousel.insertBefore(link, controls);
    return link;
  });

  const selectors = featured.map((project, index) => {
    const button = document.createElement("button");
    button.className = "featured-step";
    button.type = "button";
    button.setAttribute("aria-label", "显示 " + project.name + " 封面");
    button.setAttribute("aria-pressed", index === 0);
    button.append(document.createElement("span"));
    button.addEventListener("click", () => select(index));
    controls.insertBefore(button, rotation);
    return button;
  });

  async function select(index) {
    requested = index;
    if (switching) return;
    if (index === active) {
      schedule();
      return;
    }

    switching = true;
    clearTimeout(timer);
    const incoming = slides[index];
    const image = incoming.firstElementChild;
    let transitionStartedAt;
    try {
      image.loading = "eager";
      if (image.decode) await image.decode();
      if (requested !== index) return;

      const outgoing = slides[active];
      const direction = index === (active + 1) % slides.length || index > active ? 1 : -1;
      selectors[active].setAttribute("aria-pressed", "false");
      outgoing.inert = true;
      active = index;
      incoming.classList.add("is-entering");
      incoming.hidden = false;
      transitionStartedAt = performance.now();
      selectors[active].setAttribute("aria-pressed", "true");

      try {
        if (!reducedMotion.matches && incoming.animate) {
          const travel = image.animate([
            { transform: `translateX(${18 * direction}px) scale(1.025)` },
            { transform: "translateX(0) scale(1)" }
          ], { duration: 760, easing: "linear" });
          const fade = incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 760,
            easing: "cubic-bezier(.32,0,.24,1)"
          });
          await Promise.allSettled([travel.finished, fade.finished]);
        }
      } finally {
        outgoing.hidden = true;
        outgoing.inert = false;
        incoming.classList.remove("is-entering");
      }
    } catch {
      if (requested === index) requested = active;
    } finally {
      switching = false;
      if (requested !== active) select(requested);
      else if (transitionStartedAt === undefined) schedule();
      else schedule(Math.max(0, rotationInterval - (performance.now() - transitionStartedAt)));
    }
  }

  function schedule(delay = rotationInterval) {
    clearTimeout(timer);
    const focused = carousel.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
    const explicitlyRestarted = restartWithFocus && document.activeElement === rotation;
    if (switching || !inView || document.hidden || paused || (focused && !explicitlyRestarted)) return;
    timer = setTimeout(() => select((active + 1) % slides.length), delay);
  }

  function updateRotation() {
    rotation.dataset.paused = paused;
    rotation.setAttribute("aria-label", paused ? "继续轮播" : "暂停轮播");
    schedule();
  }

  rotation.addEventListener("click", () => {
    paused = !paused;
    restartWithFocus = !paused;
    updateRotation();
  });
  carousel.addEventListener("focusin", () => schedule());
  carousel.addEventListener("focusout", () => {
    restartWithFocus = false;
    queueMicrotask(schedule);
  });
  reducedMotion.addEventListener("change", (event) => {
    paused = event.matches;
    updateRotation();
  });
  document.addEventListener("visibilitychange", () => schedule());

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.2;
      schedule();
    }, { threshold: 0.2 }).observe(carousel);
  } else {
    inView = true;
  }
  controls.hidden = false;
  updateRotation();
}
