{
  const carousel = document.querySelector(".featured-carousel");
  const controls = carousel.querySelector(".featured-controls");
  const { projects } = window.portfolio;
  const picks = [
    "transsion", "t33", "navee-ut5", "syinix",
    "navee", "china-resources-tower", "t33-exhibition", "t33-wayfinding"
  ];
  const featured = picks.map((id) => projects.find((project) => project.id === id));
  const rotationInterval = 3000;
  const videoInterval = 5000;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let inView = false;
  let active = 0;
  let requested = 0;
  let switching = false;
  let timer;
  const videos = new Map();

  const slides = featured.map((project, index) => {
    const link = document.createElement("a");
    link.className = "featured-slide";
    link.href = "#project/" + project.id;
    link.setAttribute("aria-label", "查看 " + project.chinese);
    link.hidden = index !== 0;
    const image = document.createElement("img");
    image.src = project.carouselCover ?? project.featuredCover ?? project.cover;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    link.append(image);
    if (project.carouselVideo) {
      const video = document.createElement("video");
      videos.set(index, video);
      video.className = "featured-video";
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.setAttribute("aria-hidden", "true");
      video.addEventListener("playing", () => video.classList.add("is-playing"));
      video.addEventListener("error", () => video.classList.remove("is-playing"));
      link.append(video);
    }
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
    controls.append(button);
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
      const outgoingVideo = videos.get(active);
      const direction = index === (active + 1) % slides.length || index > active ? 1 : -1;
      selectors[active].setAttribute("aria-pressed", "false");
      outgoing.inert = true;
      outgoingVideo?.pause();
      active = index;
      incoming.classList.add("is-entering");
      incoming.hidden = false;
      transitionStartedAt = performance.now();
      selectors[active].setAttribute("aria-pressed", "true");
      syncVideo();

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
        if (outgoingVideo) {
          if (outgoingVideo.currentTime) outgoingVideo.currentTime = 0;
          outgoingVideo.classList.remove("is-playing");
        }
      }
    } catch {
      if (requested === index) requested = active;
    } finally {
      switching = false;
      if (requested !== active) select(requested);
      else schedule(transitionStartedAt === undefined ? 0 : performance.now() - transitionStartedAt);
    }
  }

  function prepareVideo(index) {
    const video = videos.get(index);
    if (video && !video.src) video.src = featured[index].carouselVideo;
  }

  function syncVideo() {
    const video = videos.get(active);
    if (!video) return;
    if (!inView || document.hidden || reducedMotion.matches) {
      video.pause();
      video.classList.remove("is-playing");
      return;
    }
    prepareVideo(active);
    if (video.paused && !video.ended) video.play().catch(() => {});
  }

  function schedule(elapsed = 0) {
    clearTimeout(timer);
    syncVideo();
    const focused = carousel.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
    if (switching || !inView || document.hidden || reducedMotion.matches || focused) return;
    const next = (active + 1) % slides.length;
    const interval = videos.has(active) ? videoInterval : rotationInterval;
    slides[next].firstElementChild.loading = "eager";
    prepareVideo(next);
    timer = setTimeout(() => select(next), Math.max(0, interval - elapsed));
  }

  carousel.addEventListener("focusin", () => schedule());
  carousel.addEventListener("focusout", () => queueMicrotask(schedule));
  reducedMotion.addEventListener("change", () => schedule());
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
  schedule();
}
