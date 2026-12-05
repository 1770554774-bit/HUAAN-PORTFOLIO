const { chapters, projects, galleryPreviews = {} } = window.portfolio;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const hero = document.querySelector(".hero-frame");
const logoTrack = document.querySelector(".logo-marquee-track");
const loopedLogos = logoTrack.firstElementChild.cloneNode(true);
loopedLogos.setAttribute("aria-hidden", "true");
logoTrack.append(loopedLogos);
logoTrack.classList.add("is-looping");
const tabs = document.querySelector("#chapters");
const panel = document.querySelector("#chapter-panel");
const grid = document.querySelector("#work-grid");
const empty = document.querySelector("#chapter-empty");
const archive = document.querySelector("#archive-list");
const preview = document.querySelector(".archive-preview");
const detail = document.querySelector("#project-dialog");
const content = document.querySelector("#project-content");
const lightbox = document.querySelector("#lightbox");
const contactDialog = document.querySelector("#contact-dialog");
const format = (number) => String(number).padStart(2, "0");
const caseHash = (id) => "#project/" + id;
const launchProjects = projects.filter((project) => project.chapter === "product");
const launchSeries = { id: "product-launch-series", name: "新品系列发布", category: chapters.find((chapter) => chapter.id === "product").title };
const archiveProjects = [launchSeries, ...projects.filter((project) => project.chapter !== "product"), ...launchProjects];
let activeChapter;
let activeProject;
let activeGallery = [];
let imageIndex = 0;
let returnPath = "#work";
let caseTrigger;

function cover(project, source = project.thumbnail ?? project.cover, loading = "lazy") {
  if (project.coverReady) {
    return `<img src="${source}" loading="${loading}" decoding="async" alt="${project.coverAlt}">`;
  }
  return `<span aria-hidden="true" class="cover-art" data-art="${project.id}" style="--art-color:${project.color};--art-bg:${project.background}"></span>`;
}

function galleryImage(source, caption) {
  const preview = galleryPreviews[source];
  const dimensions = preview ? ` width="${preview[3]}" height="${preview[4]}"` : "";
  const image = `<img src="${source}" alt="${caption}" loading="lazy" decoding="async"${dimensions}>`;
  if (!preview) return image;
  const [mobile, mobileWidth, mobileHeight, width] = preview;
  return `<picture><source media="(max-width: 650px)" srcset="${mobile} ${mobileWidth}w, ${source} ${width}w" sizes="calc(100vw - 32px)" width="${mobileWidth}" height="${mobileHeight}">${image}</picture>`;
}

function selectChapter(id) {
  activeChapter = chapters.find((chapter) => chapter.id === id);
  const visibleProjects = projects.filter((project) => project.chapter === id);
  tabs.querySelectorAll("button").forEach((button) => {
    const selected = button.dataset.chapter === id;
    button.setAttribute("aria-selected", selected);
    button.tabIndex = selected ? 0 : -1;
  });
  panel.setAttribute("aria-labelledby", "tab-" + id);
  const hasProjects = visibleProjects.length > 0;
  grid.hidden = !hasProjects;
  empty.hidden = hasProjects;
  empty.innerHTML = hasProjects ? "" : `<h3>${activeChapter.title}</h3><p>项目内容待更新。</p>`;
  grid.innerHTML = visibleProjects.map((project, index) => `
    <a href="${caseHash(project.id)}" class="work-card" aria-label="查看 ${project.chinese}">
      <div class="work-media">${cover(project)}</div>
      <div class="work-info"><small>${format(index + 1)}</small><strong>${project.name}</strong><span class="category">${project.category}</span></div>
    </a>`).join("");
}

tabs.innerHTML = chapters.map((chapter, index) => `
  <button class="chapter" id="tab-${chapter.id}" role="tab" type="button" data-chapter="${chapter.id}" aria-controls="chapter-panel">
    <small>${format(index + 1)} / ${chapter.label}</small><strong>${chapter.title}</strong>
  </button>`).join("");
tabs.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) selectChapter(button.dataset.chapter);
});
tabs.addEventListener("pointerover", (event) => {
  if (event.pointerType !== "mouse") return;
  const button = event.target.closest("button");
  if (button && button.dataset.chapter !== activeChapter.id) selectChapter(button.dataset.chapter);
});
tabs.addEventListener("keydown", (event) => {
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  const index = chapters.indexOf(activeChapter);
  const next = chapters[(index + direction + chapters.length) % chapters.length];
  selectChapter(next.id);
  tabs.querySelector("[aria-selected=true]").focus();
});
selectChapter("brand");

archive.innerHTML = archiveProjects.map((project, index) => {
  const category = project.chapter === "product" ? launchSeries.category : project.category;
  return `
  <a class="archive-row" href="${caseHash(project.id)}" data-project="${project.id}">
    <small>${format(index + 1)}</small><strong>${project.name}</strong><small>${project.archiveCategory ?? category}</small><span aria-hidden="true">↗</span>
  </a>`;
}).join("");
archive.addEventListener("pointermove", (event) => {
  const row = event.target.closest(".archive-row");
  if (!finePointer.matches || !row) return;
  const project = archiveProjects.find((entry) => entry.id === row.dataset.project);
  if (preview.dataset.project !== project.id) {
    preview.innerHTML = cover(project === launchSeries ? launchProjects[0] : project);
    preview.dataset.project = project.id;
  }
  const x = Math.max(8, Math.min(innerWidth - preview.offsetWidth - 16, event.clientX + 26));
  const y = Math.max(8, Math.min(innerHeight - preview.offsetHeight - 16, event.clientY - preview.offsetHeight * .65));
  preview.style.setProperty("--preview-x", x + "px");
  preview.style.setProperty("--preview-y", y + "px");
  preview.classList.add("visible");
});
archive.addEventListener("pointerleave", () => preview.classList.remove("visible"));

function showImage(index) {
  imageIndex = (index + activeGallery.length) % activeGallery.length;
  const [src, caption] = activeGallery[imageIndex];
  const image = lightbox.querySelector("img");
  image.src = src;
  image.alt = caption;
  lightbox.querySelector("figcaption").textContent = caption;
  lightbox.querySelector("output").textContent = `${format(imageIndex + 1)} / ${format(activeGallery.length)}`;
}

function renderCase(project) {
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const chapter = chapters.find((entry) => entry.id === project.chapter);
  activeGallery = [
    ...(project.coverReady ? [[project.cover, project.coverAlt]] : []),
    ...project.gallery.filter((image) => image[2])
  ];
  const galleryOffset = project.coverReady ? 1 : 0;
  const gallery = activeGallery.slice(galleryOffset).map(([source, caption, , heading], index) => `
    ${heading ? `<h4 class="case-gallery-heading">${heading}</h4>` : ""}
    <figure><button type="button" data-image="${index + galleryOffset}" aria-label="放大图片：${caption}">${galleryImage(source, caption)}</button><figcaption>${caption}</figcaption></figure>
  `).join("");
  const captions = project.gallery.map((image) => `<li>${image[1]}</li>`).join("");
  return `
    <p class="project-meta">${chapter.english} / ${project.category}</p>
    <h2 class="project-title" id="project-title">${project.name}</h2>
    <p class="project-subtitle">${project.chinese}</p>
    ${project.chapter === "product" ? `<a class="project-series-link" href="${caseHash(launchSeries.id)}">查看新品系列发布</a>` : ""}
    ${project.coverReady
      ? `<button class="project-visual project-cover" type="button" data-image="0" aria-label="放大封面">${cover(project, project.cover, "eager")}</button>`
      : `<div class="project-visual">${cover(project)}</div>`}
    <div class="project-description"><h3>项目概览</h3><div><p>${project.description}</p><p>${project.approach}</p>
    ${project.url ? `<a class="case-link" href="${project.url}" target="_blank" rel="noopener noreferrer">${project.linkLabel}</a>` : ""}</div></div>
    ${project.caseVideo ? `<section class="case-gallery" aria-labelledby="case-video-title">
      <h3 id="case-video-title">${project.caseVideo.title}</h3>
      <video class="case-video" controls playsinline preload="none" poster="${project.carouselCover ?? project.cover}" aria-labelledby="case-video-title">
        <source src="${project.caseVideo.source}" type="video/mp4">
        <a href="${project.caseVideo.source}">打开视频</a>
      </video>
    </section>` : ""}
    ${gallery
      ? `<section class="case-gallery"><h3>项目图版</h3>${gallery}</section>`
      : captions ? `<section class="case-gallery"><h3>项目内容</h3><ul>${captions}</ul></section>` : ""}
    ${project.research ? `<section class="project-description">
      <h3>第三方设计分析</h3>
      <div><p>${project.research.publisher}</p><a class="case-link" href="${project.research.url}" target="_blank" rel="noopener noreferrer">阅读分析原文（微信）</a></div>
    </section>` : ""}
    <a href="${caseHash(next.id)}" class="project-next"><span>下一个项目</span><strong>${next.name}</strong></a>`;
}

function renderLaunchSeries() {
  const cards = launchProjects.map((project) => `
    <a class="work-card" href="${caseHash(project.id)}" aria-label="查看 ${project.chinese}">
      <div class="work-media">${cover(project)}</div>
      <h3>${project.name}</h3>
    </a>`).join("");
  const next = archiveProjects[1];
  return `
    <p class="project-meta">NEW PRODUCT LAUNCH</p>
    <h2 class="project-title project-series-title" id="project-title">${launchSeries.name}</h2>
    <div class="project-series-grid">${cards}</div>
    <a href="${caseHash(next.id)}" class="project-next"><span>下一个项目</span><strong>${next.name}</strong></a>`;
}

function showProject(project) {
  content.querySelector(".case-video")?.pause();
  activeProject = project;
  activeGallery = [];
  content.innerHTML = project === launchSeries ? renderLaunchSeries() : renderCase(project);
  preview.classList.remove("visible");
  document.body.classList.add("dialog-open");
  if (!detail.open) detail.showModal();
  detail.scrollTo({ top: 0, behavior: "instant" });
  document.querySelector("#project-close").focus({ preventScroll: true });
}

function syncRoute() {
  const project = location.hash === caseHash(launchSeries.id) ? launchSeries : projects.find((entry) =>
    caseHash(entry.id) === location.hash || entry.aliases?.some((id) => caseHash(id) === location.hash));
  if (project && project !== activeProject) showProject(project);
  if (!project && detail.open) {
    if (lightbox.open) lightbox.close();
    content.querySelector(".case-video")?.pause();
    detail.close();
    activeProject = undefined;
    document.body.classList.remove("dialog-open");
    caseTrigger?.focus({ preventScroll: true });
    caseTrigger = undefined;
  }
}

function closeProject() {
  if (history.state?.portfolioCase) {
    history.back();
    return;
  }
  history.replaceState(null, "", returnPath);
  syncRoute();
}

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#project/"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  if (detail.open) {
    history.replaceState(history.state, "", link.hash);
  } else {
    caseTrigger = link;
    returnPath = location.hash || "#work";
    history.pushState({ portfolioCase: true }, "", link.hash);
  }
  syncRoute();
});
window.addEventListener("hashchange", syncRoute);
window.addEventListener("popstate", syncRoute);
document.querySelector("#project-close").addEventListener("click", closeProject);
document.querySelector("#project-home").addEventListener("click", (event) => {
  event.preventDefault();
  closeProject();
  document.querySelector("#work").scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth" });
});
detail.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeProject();
});
content.addEventListener("click", (event) => {
  const button = event.target.closest("[data-image]");
  if (!button) return;
  showImage(Number(button.dataset.image));
  lightbox.showModal();
});
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox || event.target.closest(".lightbox-close")) lightbox.close();
  const button = event.target.closest("[data-image-step]");
  if (button) showImage(imageIndex + Number(button.dataset.imageStep));
});
lightbox.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") showImage(imageIndex - 1);
  if (event.key === "ArrowRight") showImage(imageIndex + 1);
});
syncRoute();

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
function toggleMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
}
menu.addEventListener("click", () => toggleMenu(!nav.classList.contains("open")));
nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
document.querySelector("#contact-button").addEventListener("click", () => {
  contactDialog.showModal();
});
document.querySelector("#contact-close").addEventListener("click", () => contactDialog.close());
contactDialog.addEventListener("click", (event) => {
  if (event.target === contactDialog) contactDialog.close();
});

if ("IntersectionObserver" in window && !reduceMotion.matches) {
  document.documentElement.classList.add("motion");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: .09 });
  document.querySelectorAll(".reveal, .reveal-text").forEach((element) => observer.observe(element));
}
hero.addEventListener("pointermove", (event) => {
  if (reduceMotion.matches || !finePointer.matches) return;
  const frame = hero.getBoundingClientRect();
  hero.style.setProperty("--hero-x", ((event.clientX - frame.left) / frame.width - .5) * -20 + "px");
  hero.style.setProperty("--hero-y", ((event.clientY - frame.top) / frame.height - .5) * -18 + "px");
});
hero.addEventListener("pointerleave", () => {
  hero.style.removeProperty("--hero-x");
  hero.style.removeProperty("--hero-y");
});
