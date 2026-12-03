(() => {
  "use strict";

  const SESSION_KEY = "afvn_console_session_v1";
  const TELEMETRY_KEY = "afvn_studio_telemetry_v1";
  const CUSTOM_PROJECTS_KEY = "afvn_studio_projects_v1";

  const CATEGORY_LABELS = {
    brand: "Brand Identity",
    web: "Web Development",
    ui: "UI/UX Design",
    poster: "Poster Design",
    illustration: "Digital Illustration",
  };

  const authGate = document.getElementById("auth-gate");
  const workspace = document.getElementById("console-workspace");
  const connectionBadge = document.getElementById("connection-badge");
  const logoutBtn = document.getElementById("logout-btn");
  const apiConnectForm = document.getElementById("api-connect-form");
  const enterLocalBtn = document.getElementById("enter-local-btn");
  const gateError = document.getElementById("gate-error");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2500);
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(session) {
    if (!session) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }

  function renderWorkspace() {
    const session = getSession();
    const unlocked = Boolean(session);
    if (authGate) authGate.hidden = unlocked;
    if (workspace) workspace.hidden = !unlocked;
    if (logoutBtn) logoutBtn.hidden = !unlocked;

    if (!session) {
      if (connectionBadge) connectionBadge.textContent = "Locked";
      return;
    }

    if (connectionBadge) {
      connectionBadge.textContent =
        session.mode === "api" ? "Private API Connected" : "Local Preview Mode";
    }

    loadInsights(session);
    renderProjectsList();
    updateUtmOutput();
  }

  apiConnectForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const endpointInput = document.getElementById("api-endpoint");
    const tokenInput = document.getElementById("api-token");
    const endpoint = endpointInput?.value.trim().replace(/\/+$/, "") || "";
    const token = tokenInput?.value.trim() || "";

    if (!endpoint.startsWith("https://") || !token) {
      if (gateError) {
        gateError.textContent = "Enter a valid HTTPS backend URL and session token.";
        gateError.hidden = false;
      }
      return;
    }

    try {
      const res = await fetch(`${endpoint}/admin/health`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (gateError) gateError.hidden = true;
      setSession({ mode: "api", endpoint, token });
      renderWorkspace();
      showToast("Connected to Private API");
    } catch {
      if (gateError) {
        gateError.textContent =
          "Could not verify token with that endpoint. Check URL/CORS or use Local Preview.";
        gateError.hidden = false;
      }
    }
  });

  enterLocalBtn?.addEventListener("click", () => {
    setSession({ mode: "local" });
    renderWorkspace();
  });

  logoutBtn?.addEventListener("click", () => {
    setSession(null);
    renderWorkspace();
    showToast("Signed out");
  });

  // Tabs
  const tabButtons = document.querySelectorAll("[data-tab]");
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabButtons.forEach((b) => {
        const active = b.dataset.tab === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.hidden = panel.id !== `tab-${target}`;
      });
    });
  });

  // Insights
  async function loadInsights(session) {
    const banner = document.getElementById("insights-mode-banner");
    let data = { visits: 0, referrers: {}, clicks: {}, lastVisit: null };

    if (session.mode === "api") {
      if (banner) {
        banner.textContent = "Showing live visitor insights from your private authenticated backend.";
      }
      try {
        const res = await fetch(`${session.endpoint}/admin/insights`, {
          headers: { Authorization: `Bearer ${session.token}` },
        });
        if (res.ok) data = await res.json();
      } catch {
        if (banner) banner.textContent = "Failed to fetch live insights from API.";
      }
    } else {
      if (banner) {
        banner.textContent =
          "Local Preview Mode: showing visits & clicks recorded in this browser. Connect a private backend API for global cross-visitor analytics.";
      }
      try {
        const raw = localStorage.getItem(TELEMETRY_KEY);
        if (raw) data = JSON.parse(raw);
      } catch {
        // Ignore
      }
    }

    const totalClicks = Object.values(data.clicks || {}).reduce((sum, n) => sum + Number(n || 0), 0);
    const refEntries = Object.entries(data.referrers || {}).sort((a, b) => b[1] - a[1]);
    const clickEntries = Object.entries(data.clicks || {}).sort((a, b) => b[1] - a[1]);

    const visitsEl = document.getElementById("metric-visits");
    const clicksEl = document.getElementById("metric-clicks");
    const topEl = document.getElementById("metric-top-source");
    const lastEl = document.getElementById("metric-last-visit");

    if (visitsEl) visitsEl.textContent = String(data.visits || 0);
    if (clicksEl) clicksEl.textContent = String(totalClicks);
    if (topEl) topEl.textContent = refEntries[0] ? refEntries[0][0] : "—";
    if (lastEl) {
      lastEl.textContent = data.lastVisit
        ? new Date(data.lastVisit).toLocaleString()
        : "No visits yet";
    }

    renderKeyValueList("referrer-list", refEntries, "No traffic sources recorded yet.");
    renderKeyValueList("clicks-list", clickEntries, "No button/project clicks recorded yet.");
  }

  function renderKeyValueList(id, entries, emptyText) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = "";
    if (!entries.length) {
      const li = document.createElement("li");
      li.textContent = emptyText;
      el.appendChild(li);
      return;
    }
    entries.forEach(([label, count]) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.textContent = label;
      const strong = document.createElement("strong");
      strong.textContent = `${count}x`;
      li.append(span, strong);
      el.appendChild(li);
    });
  }

  document.getElementById("reset-telemetry-btn")?.addEventListener("click", () => {
    localStorage.removeItem(TELEMETRY_KEY);
    const session = getSession();
    if (session) loadInsights(session);
    showToast("Local telemetry cleared");
  });

  // UTM Builder
  const utmChannel = document.getElementById("utm-channel");
  const utmOutput = document.getElementById("utm-output");

  function updateUtmOutput() {
    if (!utmChannel || !utmOutput) return;
    const base = "https://afvndesigns.github.io/";
    utmOutput.value = `${base}?utm_source=${encodeURIComponent(utmChannel.value)}`;
  }

  utmChannel?.addEventListener("change", updateUtmOutput);
  document.getElementById("copy-utm-btn")?.addEventListener("click", async () => {
    if (!utmOutput) return;
    try {
      await navigator.clipboard.writeText(utmOutput.value);
      showToast("Tracked URL copied");
    } catch {
      showToast(utmOutput.value);
    }
  });

  // Custom Projects Manager
  function getCustomProjects() {
    try {
      const raw = localStorage.getItem(CUSTOM_PROJECTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCustomProjects(items) {
    localStorage.setItem(CUSTOM_PROJECTS_KEY, JSON.stringify(items));
  }

  function renderProjectsList() {
    const list = document.getElementById("projects-list");
    if (!list) return;
    const items = getCustomProjects();
    list.innerHTML = "";
    if (!items.length) {
      const li = document.createElement("li");
      li.textContent = "No custom projects added yet (curated studio items are live on /).";
      list.appendChild(li);
      return;
    }

    items.forEach((item, index) => {
      const li = document.createElement("li");
      const info = document.createElement("span");
      info.textContent = `${item.title} (${item.categoryLabel || item.category})`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "copy-btn";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", () => {
        const next = getCustomProjects().filter((_, i) => i !== index);
        saveCustomProjects(next);
        renderProjectsList();
        showToast("Project removed");
      });

      li.append(info, delBtn);
      list.appendChild(li);
    });
  }

  document.getElementById("project-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("proj-title")?.value.trim() || "";
    const category = document.getElementById("proj-category")?.value || "web";
    const tools = document.getElementById("proj-tools")?.value.trim() || "";
    const link = document.getElementById("proj-link")?.value.trim() || "";
    const description = document.getElementById("proj-desc")?.value.trim() || "";

    if (!title || !description) return;

    const project = {
      title,
      category,
      categoryLabel: CATEGORY_LABELS[category] || category,
      tools,
      link,
      description,
      year: String(new Date().getFullYear()),
    };

    const session = getSession();
    if (session?.mode === "api") {
      try {
        await fetch(`${session.endpoint}/admin/projects`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify(project),
        });
      } catch {
        showToast("API save failed — saved locally instead");
      }
    }

    const items = getCustomProjects();
    items.unshift(project);
    saveCustomProjects(items);
    e.target.reset();
    renderProjectsList();
    showToast("Project saved");
  });

  document.getElementById("export-projects-btn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(getCustomProjects(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "afvn-projects.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Live SEO Audit of "/"
  async function runSeoAudit() {
    const list = document.getElementById("seo-audit-list");
    if (!list) return;
    list.innerHTML = "<li><span>Auditing homepage...</span><strong>Running</strong></li>";

    try {
      const res = await fetch("../index.html");
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, "text/html");

      const title = doc.querySelector("title")?.textContent?.trim() || "";
      const desc = doc.querySelector('meta[name="description"]')?.getAttribute("content") || "";
      const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
      const ogImg = doc.querySelector('meta[property="og:image"]')?.getAttribute("content") || "";
      const ldJson = doc.querySelector('script[type="application/ld+json"]')?.textContent || "";
      const h1Count = doc.querySelectorAll("h1").length;
      const missingAlt = Array.from(doc.querySelectorAll("img")).filter(
        (img) => !img.hasAttribute("alt")
      ).length;

      const checks = [
        [`Title tag (${title.length} chars)`, title.length >= 30 && title.length <= 65],
        [`Meta description (${desc.length} chars)`, desc.length >= 100 && desc.length <= 170],
        [`Canonical URL (${canonical || "missing"})`, canonical === "https://afvndesigns.github.io/"],
        ["Open Graph preview image", Boolean(ogImg)],
        ["JSON-LD structured data", Boolean(ldJson)],
        [`Single <h1> heading (${h1Count})`, h1Count === 1],
        [`Images missing alt attribute: ${missingAlt}`, missingAlt === 0],
      ];

      list.innerHTML = "";
      checks.forEach(([label, passed]) => {
        const li = document.createElement("li");
        const span = document.createElement("span");
        span.textContent = label;
        const strong = document.createElement("strong");
        strong.className = passed ? "ok" : "warn";
        strong.textContent = passed ? "PASS" : "CHECK";
        li.append(span, strong);
        list.appendChild(li);
      });
    } catch {
      list.innerHTML = "<li><span>Unable to load homepage for audit.</span><strong>Error</strong></li>";
    }
  }

  document.getElementById("run-seo-audit-btn")?.addEventListener("click", runSeoAudit);

  renderWorkspace();
})();
