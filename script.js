(() => {
  "use strict";

  document.documentElement.classList.add("js-ready");

  const TELEMETRY_KEY = "afvn_studio_telemetry_v1";
  const CUSTOM_PROJECTS_KEY = "afvn_studio_projects_v1";

  // Mobile navigation
  const navToggle = document.getElementById("nav-toggle");
  const navMenu = document.getElementById("nav-menu");

  function setMenuOpen(open) {
    if (!navToggle || !navMenu) return;
    navToggle.setAttribute("aria-expanded", String(open));
    navMenu.classList.toggle("is-open", open);
  }

  navToggle?.addEventListener("click", () => {
    const isOpen = navToggle.getAttribute("aria-expanded") === "true";
    setMenuOpen(!isOpen);
  });

  navMenu?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenuOpen(false));
  });

  // Scroll reveal
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // Lightweight local telemetry (no external database IDs or keys exposed)
  function getTelemetry() {
    try {
      const raw = localStorage.getItem(TELEMETRY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage restrictions
    }
    return { visits: 0, referrers: {}, clicks: {}, utmSources: {}, lastVisit: null };
  }

  function saveTelemetry(data) {
    try {
      localStorage.setItem(TELEMETRY_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage restrictions
    }
  }

  function classifySource() {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get("utm_source") || params.get("ref");
    if (utm) return { source: utm, kind: "utm" };

    const ref = document.referrer;
    if (!ref) return { source: "Direct / Bookmark", kind: "referrer" };
    try {
      const host = new URL(ref).hostname.replace(/^www\./, "");
      if (host.includes("google.")) return { source: "Google Search", kind: "referrer" };
      if (host.includes("bing.")) return { source: "Bing Search", kind: "referrer" };
      if (host.includes("instagram.")) return { source: "Instagram", kind: "referrer" };
      if (host.includes("linkedin.")) return { source: "LinkedIn", kind: "referrer" };
      if (host.includes("whatsapp.") || host.includes("wa.me")) return { source: "WhatsApp", kind: "referrer" };
      return { source: host, kind: "referrer" };
    } catch {
      return { source: "Direct / Unknown", kind: "referrer" };
    }
  }

  function recordVisit() {
    const data = getTelemetry();
    data.visits += 1;
    data.lastVisit = new Date().toISOString();
    const { source, kind } = classifySource();
    if (kind === "utm") {
      data.utmSources[source] = (data.utmSources[source] || 0) + 1;
    }
    data.referrers[source] = (data.referrers[source] || 0) + 1;
    saveTelemetry(data);
  }

  function recordClick(trackId) {
    if (!trackId) return;
    const data = getTelemetry();
    data.clicks[trackId] = (data.clicks[trackId] || 0) + 1;
    saveTelemetry(data);
  }

  recordVisit();

  document.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target.closest("[data-track]") : null;
    if (target) {
      recordClick(target.getAttribute("data-track"));
    }
  });

  // Portfolio filtering
  const filterButtons = document.querySelectorAll(".filter-btn");
  const workGrid = document.getElementById("work-grid");
  const emptyFilterMsg = document.getElementById("empty-filter-msg");

  function applyFilter(filter) {
    filterButtons.forEach((btn) => {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    const cards = workGrid ? workGrid.querySelectorAll(".work-card") : [];
    let visibleCount = 0;

    cards.forEach((card) => {
      const matches = filter === "all" || card.dataset.category === filter;
      card.hidden = !matches;
      if (matches) visibleCount += 1;
    });

    if (emptyFilterMsg) {
      emptyFilterMsg.hidden = visibleCount > 0;
    }
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter || "all";
      recordClick(`filter-${filter}`);
      applyFilter(filter);
    });
  });

  // Pre-select service from Services section
  const serviceSelect = document.getElementById("client-service");
  document.querySelectorAll("[data-select-service]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = btn.getAttribute("data-select-service");
      if (serviceSelect && chosen) {
        serviceSelect.value = chosen;
      }
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => {
        document.getElementById("client-name")?.focus();
      }, 450);
    });
  });

  // Project Preview Modal
  const modal = document.getElementById("project-modal");
  const modalClose = document.getElementById("modal-close");
  const modalImageWrap = document.getElementById("modal-image-wrap");
  const modalImage = document.getElementById("modal-image");
  const modalStage = document.getElementById("modal-stage");
  const modalCategory = document.getElementById("modal-category");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalHighlights = document.getElementById("modal-highlights");
  const modalTools = document.getElementById("modal-tools");
  const modalLink = document.getElementById("modal-link");
  const modalInquire = document.getElementById("modal-inquire");

  function renderStagePreview(mode, title, category) {
    if (!modalStage) return;
    if (!mode) {
      modalStage.innerHTML = "";
      modalStage.hidden = true;
      return;
    }

    modalStage.innerHTML = "";
    const win = document.createElement("div");
    win.className = "stage-window";

    const top = document.createElement("div");
    top.className = "stage-top";
    top.innerHTML = `<span></span><span></span><span></span><small style="margin-left:auto">${category || "Preview"}</small>`;

    const body = document.createElement("div");
    body.className = "stage-body";

    const kicker = document.createElement("span");
    kicker.className = "art-mono";
    kicker.textContent = "INTERACTIVE STUDIO PREVIEW";

    const heading = document.createElement("strong");
    heading.textContent = title || "";

    const caption = document.createElement("p");
    const captions = {
      portal: "Structured registration form, schedule validation & mobile-first flow.",
      webapp: "Responsive web platform engineered for speed and clear discovery.",
      dashboard: "Modular TypeScript UI components with structured data layout.",
      edtech: "Clean script typography and distraction-free study progression.",
      poster: "High-contrast campaign layout prepared for both print and social media.",
      illustration: "Custom layered Procreate illustration delivered in high resolution.",
    };
    caption.textContent = captions[mode] || "Curated studio showcase by AFVN Designs.";

    body.append(kicker, heading, caption);
    win.append(top, body);
    modalStage.append(win);
    modalStage.hidden = false;
  }

  function openProjectModal({ title, category, desc, tools, img, preview, highlights, link, linkLabel }) {
    if (!modal) return;
    if (modalCategory) modalCategory.textContent = category || "Portfolio";
    if (modalTitle) modalTitle.textContent = title || "";
    if (modalDesc) modalDesc.textContent = desc || "";
    if (modalTools) modalTools.textContent = tools ? `Tools: ${tools}` : "";

    if (modalHighlights) {
      modalHighlights.innerHTML = "";
      if (highlights) {
        highlights.split("|").forEach((item) => {
          const clean = item.trim();
          if (!clean) return;
          const li = document.createElement("li");
          li.textContent = clean;
          modalHighlights.appendChild(li);
        });
        modalHighlights.hidden = modalHighlights.children.length === 0;
      } else {
        modalHighlights.hidden = true;
      }
    }

    if (modalImageWrap && modalImage) {
      if (img) {
        modalImage.src = img;
        modalImage.alt = title || "Project preview";
        modalImageWrap.hidden = false;
        if (modalStage) modalStage.hidden = true;
      } else {
        modalImage.src = "";
        modalImageWrap.hidden = true;
        renderStagePreview(preview, title, category);
      }
    }

    if (modalLink) {
      if (link) {
        modalLink.href = link;
        modalLink.textContent = linkLabel || "Open Project";
        modalLink.hidden = false;
      } else {
        modalLink.hidden = true;
      }
    }

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modalClose?.focus();
  }

  function closeProjectModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  function attachInspectHandler(btn) {
    btn.addEventListener("click", () => {
      openProjectModal({
        title: btn.dataset.modalTitle,
        category: btn.dataset.modalCategory,
        desc: btn.dataset.modalDesc,
        tools: btn.dataset.modalTools,
        img: btn.dataset.modalImg,
        preview: btn.dataset.modalPreview,
        highlights: btn.dataset.modalHighlights,
        link: btn.dataset.modalLink,
        linkLabel: btn.dataset.modalLinkLabel,
      });
    });
  }

  document.querySelectorAll(".work-inspect").forEach(attachInspectHandler);

  // Render projects added locally in /vn console (if any on this browser)
  function renderSavedCustomProjects() {
    if (!workGrid) return;
    try {
      const raw = localStorage.getItem(CUSTOM_PROJECTS_KEY);
      if (!raw) return;
      const items = JSON.parse(raw);
      if (!Array.isArray(items)) return;

      items.forEach((item) => {
        if (!item || !item.title || !item.category) return;
        const article = document.createElement("article");
        article.className = "work-card";
        article.dataset.category = item.category;

        const media = document.createElement("div");
        media.className = "work-media work-media-mockup art-gold";

        const frame = document.createElement("div");
        frame.className = "mockup-poster-frame";
        const mono = document.createElement("span");
        mono.className = "art-mono";
        mono.textContent = (item.categoryLabel || item.category).toUpperCase();
        const strong = document.createElement("strong");
        strong.textContent = item.title;
        frame.append(mono, strong);
        media.append(frame);

        const badge = document.createElement("span");
        badge.className = "work-badge";
        badge.textContent = item.categoryLabel || item.category;
        media.append(badge);

        const body = document.createElement("div");
        body.className = "work-body";
        const meta = document.createElement("div");
        meta.className = "work-meta";
        meta.innerHTML = `<span>AFVN Studio</span><span>${item.year || "2026"}</span>`;
        const h3 = document.createElement("h3");
        h3.textContent = item.title;
        const p = document.createElement("p");
        p.textContent = item.description || "Custom studio project.";

        const footer = document.createElement("div");
        footer.className = "work-footer";
        const tools = document.createElement("span");
        tools.className = "work-tools";
        tools.textContent = item.tools || "AFVN Studio";

        const inspectBtn = document.createElement("button");
        inspectBtn.type = "button";
        inspectBtn.className = "work-inspect";
        inspectBtn.textContent = "Preview →";
        inspectBtn.dataset.modalTitle = item.title;
        inspectBtn.dataset.modalCategory = item.categoryLabel || item.category;
        inspectBtn.dataset.modalPreview = item.category === "poster" ? "poster" : "webapp";
        inspectBtn.dataset.modalDesc = item.description || "";
        inspectBtn.dataset.modalTools = item.tools || "";
        if (item.link) {
          inspectBtn.dataset.modalLink = item.link;
          inspectBtn.dataset.modalLinkLabel = "Open Link";
        }
        attachInspectHandler(inspectBtn);

        footer.append(tools, inspectBtn);
        body.append(meta, h3, p, footer);
        article.append(media, body);
        workGrid.prepend(article);
      });
    } catch {
      // Ignore malformed storage
    }
  }

  renderSavedCustomProjects();

  modalClose?.addEventListener("click", closeProjectModal);
  modalInquire?.addEventListener("click", closeProjectModal);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeProjectModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProjectModal();
      setMenuOpen(false);
    }
  });

  // Toast helper
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  // Copy Email
  const copyEmailBtn = document.getElementById("copy-email-btn");
  copyEmailBtn?.addEventListener("click", async () => {
    const value = copyEmailBtn.dataset.copy || "afvndesigns@gmail.com";
    try {
      await navigator.clipboard.writeText(value);
      showToast("Email copied to clipboard");
    } catch {
      showToast(value);
    }
  });

  // Brief Form Builder
  const clientName = document.getElementById("client-name");
  const clientMessage = document.getElementById("client-message");
  const formError = document.getElementById("form-error");
  const sendWhatsappBtn = document.getElementById("send-whatsapp-btn");
  const sendEmailBtn = document.getElementById("send-email-btn");

  function getValidatedBrief() {
    const name = clientName?.value.trim() || "";
    const service = serviceSelect?.value || "Project";
    const message = clientMessage?.value.trim() || "";

    if (!name || !message) {
      if (formError) {
        formError.textContent = "Please enter your name and brief project details.";
        formError.hidden = false;
      }
      return null;
    }

    if (formError) formError.hidden = true;
    return { name, service, message };
  }

  sendWhatsappBtn?.addEventListener("click", () => {
    const brief = getValidatedBrief();
    if (!brief) return;
    const text = `Hi Ahammed Farhan (AFVN Designs),\n\nName: ${brief.name}\nService: ${brief.service}\nBrief: ${brief.message}`;
    const url = `https://wa.me/919605430313?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  });

  sendEmailBtn?.addEventListener("click", () => {
    const brief = getValidatedBrief();
    if (!brief) return;
    const subject = `Project Inquiry: ${brief.service} — ${brief.name}`;
    const body = `Hi Ahammed Farhan,\n\nName: ${brief.name}\nService Needed: ${brief.service}\n\nProject Details:\n${brief.message}\n\nSent via afvndesigns.github.io`;
    window.location.href = `mailto:afvndesigns@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
})();
