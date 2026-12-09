const DATA_URL = "https://cdn.jsdelivr.net/gh/nullcpy/nullcpy.github.io@main/data.json";
const BUNDLES_URL = "https://raw.githubusercontent.com/nvbangg/awesome-morphe/main/data/official-bundles.json";
const ISSUE_BASE_URL = "https://github.com/nullcpy/rvb/issues/new";
const PLAY_STORE_ICON_URL = "https://upload.wikimedia.org/wikipedia/commons/2/2f/Google_Play_2022_icon.svg";
const PAGE_BATCH_SIZE = 60;
const SITE_BUILD_VERSION = "__BUILD_VERSION__";

async function checkForNewSiteVersion() {
  if (SITE_BUILD_VERSION.startsWith("__")) return;
  try {
    const resp = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!resp.ok) return;
    const data = await resp.json();
    const latest = data && data.version;
    if (!latest || latest === SITE_BUILD_VERSION) return;
    if (sessionStorage.getItem("nullstore_reloaded_version") === latest) return;
    sessionStorage.setItem("nullstore_reloaded_version", latest);
    await fetch(window.location.href, { cache: "reload" });
    window.location.reload();
  } catch (_) {}
}

const SORT_OPTIONS = [
  {
    value: "playstore",
    label: "Popular by PlayStore",
    icon: '<svg class="sort-opt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 3 14 9-14 9V3Z"></path></svg>',
  },
  {
    value: "patches",
    label: "Most Patches",
    icon: '<svg class="sort-opt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>',
  },
  {
    value: "name",
    label: "Name",
    icon: '<svg class="sort-opt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>',
  },
];

const THEME_OPTIONS = [
  { label: "System", action: "system" },
  { label: "Light", action: "light" },
  { label: "Dark", action: "dark" },
];

let missingApps = [];
let filteredApps = [];
let renderedCount = 0;
let searchTerm = "";
let categoryFilter = "all";
let sortMode = "playstore";
let themeMode = "system";

const DOM = {};

function initDOM() {
  DOM.builds = document.getElementById("builds");
  DOM.loading = document.getElementById("loading");
  DOM.error = document.getElementById("error");
  DOM.searchInput = document.getElementById("searchInput");
  DOM.searchWrap = DOM.searchInput?.closest(".search-input-wrap");
  DOM.searchClearBtn = document.getElementById("searchClearBtn");
  DOM.sortDropdown = document.getElementById("sortDropdown");
  DOM.sortTrigger = document.getElementById("sortTrigger");
  DOM.sortTriggerIcon = document.getElementById("sortTriggerIcon");
  DOM.sortMenu = document.getElementById("sortMenu");
  DOM.categoryDropdown = document.getElementById("categoryDropdown");
  DOM.categoryDropdownTrigger = document.getElementById("categoryDropdownTrigger");
  DOM.categoryDropdownLabel = document.getElementById("categoryDropdownLabel");
  DOM.categoryDropdownCount = document.getElementById("categoryDropdownCount");
  DOM.clearCategoryFilter = document.getElementById("clearCategoryFilter");
  DOM.categoryDropdownMenu = document.getElementById("categoryDropdownMenu");
  DOM.catalogCountText = document.getElementById("catalogCountText");
  DOM.statusPill = document.getElementById("missingStatusPill");
  DOM.statusText = document.getElementById("missingStatusText");
  DOM.loadMoreWrap = document.getElementById("loadMoreWrap");
  DOM.loadMoreBtn = document.getElementById("loadMoreBtn");
  DOM.themeWrap = document.getElementById("themeMenuWrap");
  DOM.themeBtn = document.getElementById("themeMenuBtn");
  DOM.themeMenu = document.getElementById("themeMenu");
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeHtmlEntities(text) {
  if (!text) return "";
  const el = document.createElement("textarea");
  el.innerHTML = String(text);
  return el.value;
}

function normalizeForSearch(value) {
  return (value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function formatPlayStoreInstalls(n) {
  if (!n || typeof n !== "number" || n < 100) return null;
  if (n >= 1_000_000_000) return Math.floor(n / 1_000_000_000) + "B+";
  if (n >= 1_000_000) return Math.floor(n / 1_000_000) + "M+";
  if (n >= 1_000) return Math.floor(n / 1_000) + "k+";
  return Math.floor(n) + "+";
}

function setupTheme() {
  const saved = localStorage.getItem("theme");
  themeMode = ["light", "dark", "system"].includes(saved) ? saved : "system";
  applyTheme(themeMode);

  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
    if (themeMode === "system") applyTheme("system");
  });

  if (DOM.themeMenu) {
    DOM.themeMenu.innerHTML = THEME_OPTIONS.map(
      (opt) =>
        `<button type="button" class="dropdown-item" role="menuitem" data-theme="${opt.action}">${escapeHtml(opt.label)}</button>`
    ).join("");
    updateThemeMenuUI();

    DOM.themeMenu.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-theme]");
      if (!btn) return;
      themeMode = btn.dataset.theme;
      localStorage.setItem("theme", themeMode);
      applyTheme(themeMode);
      updateThemeMenuUI();
      closeAllMenus();
    });
  }

  DOM.themeBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = DOM.themeWrap.classList.contains("open");
    closeAllMenus();
    if (!isOpen) {
      DOM.themeWrap.classList.add("open");
      DOM.themeBtn.setAttribute("aria-expanded", "true");
    }
  });
}

function applyTheme(mode) {
  const isLight =
    mode === "light" || (mode === "system" && window.matchMedia("(prefers-color-scheme: light)").matches);
  document.body.classList.toggle("light-mode", isLight);
  const meta = document.getElementById("themeColorMeta");
  if (meta) meta.setAttribute("content", isLight ? "#faf8f5" : "#1a1814");
}

function updateThemeMenuUI() {
  DOM.themeMenu?.querySelectorAll("[data-theme]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === themeMode);
  });
}

function setStatusPill(state, text) {
  if (!DOM.statusPill || !DOM.statusText) return;
  DOM.statusPill.classList.remove("checking", "error", "success");
  DOM.statusPill.classList.add(state);
  DOM.statusText.textContent = text;
  const svg = DOM.statusPill.querySelector("svg");
  if (!svg) return;
  if (state === "checking") {
    svg.innerHTML = '<path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/>';
    svg.classList.add("spin");
  } else if (state === "error") {
    svg.innerHTML = '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>';
    svg.classList.remove("spin");
  } else {
    svg.innerHTML = '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>';
    svg.classList.remove("spin");
  }
}

function closeAllMenus() {
  DOM.themeWrap?.classList.remove("open");
  DOM.themeBtn?.setAttribute("aria-expanded", "false");
  DOM.sortDropdown?.classList.remove("open");
  DOM.sortTrigger?.setAttribute("aria-expanded", "false");
  DOM.categoryDropdown?.classList.remove("open");
  DOM.categoryDropdownTrigger?.setAttribute("aria-expanded", "false");
  if (DOM.categoryDropdownMenu) DOM.categoryDropdownMenu.hidden = true;
}

function setupSortMenu() {
  if (!DOM.sortMenu) return;
  DOM.sortMenu.innerHTML = SORT_OPTIONS.map(
    (opt) =>
      `<button type="button" class="dropdown-item" role="menuitem" data-sort="${opt.value}">${opt.icon}<span>${escapeHtml(opt.label)}</span></button>`
  ).join("");
  updateSortUI();

  DOM.sortTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = DOM.sortDropdown.classList.contains("open");
    closeAllMenus();
    if (!isOpen) {
      DOM.sortDropdown.classList.add("open");
      DOM.sortTrigger.setAttribute("aria-expanded", "true");
    }
  });

  DOM.sortMenu.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sort]");
    if (!btn) return;
    sortMode = btn.dataset.sort;
    updateSortUI();
    closeAllMenus();
    applyFiltersAndRender();
  });
}

function updateSortUI() {
  const current = SORT_OPTIONS.find((o) => o.value === sortMode) || SORT_OPTIONS[0];
  if (DOM.sortTriggerIcon) DOM.sortTriggerIcon.innerHTML = current.icon;
  if (DOM.sortTrigger) {
    DOM.sortTrigger.setAttribute("aria-label", `Sort by: ${current.label}`);
    DOM.sortTrigger.setAttribute("title", `Sort by: ${current.label}`);
  }
  DOM.sortMenu?.querySelectorAll("[data-sort]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.sort === sortMode);
  });
}

function setupEventListeners() {
  document.addEventListener("click", closeAllMenus);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllMenus();
  });

  let debounceTimer;
  DOM.searchInput?.addEventListener("input", () => {
    const val = DOM.searchInput.value;
    DOM.searchWrap?.classList.toggle("has-value", val.length > 0);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchTerm = val.trim().toLowerCase();
      applyFiltersAndRender();
    }, 140);
  });

  DOM.searchClearBtn?.addEventListener("click", () => {
    if (!DOM.searchInput) return;
    DOM.searchInput.value = "";
    DOM.searchWrap?.classList.remove("has-value");
    searchTerm = "";
    applyFiltersAndRender();
    DOM.searchInput.focus();
  });

  DOM.categoryDropdownTrigger?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = DOM.categoryDropdown.classList.contains("open");
    closeAllMenus();
    if (!isOpen) {
      DOM.categoryDropdown.classList.add("open");
      DOM.categoryDropdownTrigger.setAttribute("aria-expanded", "true");
      if (DOM.categoryDropdownMenu) DOM.categoryDropdownMenu.hidden = false;
    }
  });

  DOM.categoryDropdownMenu?.addEventListener("click", (e) => {
    e.stopPropagation();
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    categoryFilter = btn.dataset.category;
    closeAllMenus();
    applyFiltersAndRender();
  });

  DOM.clearCategoryFilter?.addEventListener("click", () => {
    categoryFilter = "all";
    applyFiltersAndRender();
  });

  DOM.loadMoreBtn?.addEventListener("click", () => {
    renderNextBatch();
  });

  DOM.builds?.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const summary = e.target.closest(".app-card-summary");
    if (!summary) return;
    const card = summary.closest(".app-card");
    if (!card) return;
    const isOpen = card.classList.toggle("open");
    summary.setAttribute("aria-expanded", String(isOpen));
  });
}

function extractPackagePatches(bundlesData) {
  const compat = Array.isArray(bundlesData.compatibilities) ? bundlesData.compatibilities : [];
  const bundles = Array.isArray(bundlesData.bundles) ? bundlesData.bundles : [];
  const byPkg = new Map();

  for (const bundle of bundles) {
    const bundleName = bundle.name || bundle.repo || "Unknown Bundle";
    const bundleRepo = bundle.repo || "";
    const bundleSource = bundle.source || "";
    const patches = Array.isArray(bundle.patches) ? bundle.patches : [];

    for (const patch of patches) {
      const key = patch.compatiblePackagesKey;
      if (key == null || key < 0 || key >= compat.length) continue;
      const entry = compat[key];
      const pkgs = [];

      if (Array.isArray(entry)) {
        for (const item of entry) {
          if (item && typeof item.packageName === "string") {
            pkgs.push(item.packageName);
          }
        }
      } else if (entry && typeof entry === "object") {
        for (const pkg of Object.keys(entry)) {
          pkgs.push(pkg);
        }
      }

      for (const pkg of pkgs) {
        if (!byPkg.has(pkg)) byPkg.set(pkg, []);
        byPkg.get(pkg).push({
          name: patch.name || "Unnamed patch",
          description: decodeHtmlEntities(patch.description || ""),
          isDefault: Boolean(patch.default),
          bundleName,
          bundleRepo,
          bundleSource,
        });
      }
    }
  }

  return byPkg;
}

function buildMissingApps(nullStoreData, bundlesData) {
  const nullPackages = new Set();
  const nullNames = new Set();

  for (const app of nullStoreData.apps || []) {
    if (app.appName) nullNames.add(normalizeForSearch(app.appName));
    for (const brand of app.brands || []) {
      for (const variant of brand.variants || []) {
        if (variant.packageName) nullPackages.add(variant.packageName);
      }
    }
  }

  const patchesByPkg = extractPackagePatches(bundlesData);
  const store = bundlesData.store || {};
  const result = [];

  for (const [pkg, info] of Object.entries(store)) {
    if (!info || !info.name) continue;
    if (nullPackages.has(pkg) || nullNames.has(normalizeForSearch(info.name))) continue;

    const rawPatches = patchesByPkg.get(pkg) || [];
    if (rawPatches.length === 0) continue;

    // Group patches by bundle and deduplicate identical patch names per bundle.
    const bundleMap = new Map();
    let uniquePatchCount = 0;
    const patchNamesForSearch = [];

    for (const p of rawPatches) {
      const bKey = `${p.bundleSource}:${p.bundleRepo || p.bundleName}`;
      if (!bundleMap.has(bKey)) {
        bundleMap.set(bKey, {
          name: p.bundleName,
          repo: p.bundleRepo,
          source: p.bundleSource,
          patches: [],
          seenNames: new Set(),
        });
      }
      const group = bundleMap.get(bKey);
      if (group.seenNames.has(p.name)) continue;
      group.seenNames.add(p.name);
      group.patches.push({
        name: p.name,
        description: p.description,
        isDefault: p.isDefault,
      });
      uniquePatchCount++;
      patchNamesForSearch.push(p.name);
    }

    const bundleGroups = Array.from(bundleMap.values()).map(({ seenNames, ...rest }) => rest);

    result.push({
      packageName: pkg,
      name: decodeHtmlEntities(info.name),
      category: info.category || "Uncategorized",
      iconUrl: info.iconUrl || "",
      installs: typeof info.installs === "number" ? info.installs : 0,
      description: decodeHtmlEntities(info.description || ""),
      patchCount: uniquePatchCount,
      bundleGroups,
      searchHaystack: `${info.name} ${pkg} ${info.category || ""} ${patchNamesForSearch.join(" ")}`.toLowerCase(),
      searchNorm: normalizeForSearch(`${info.name} ${pkg}`),
    });
  }

  return result;
}

function getSearchedApps() {
  if (!searchTerm) return missingApps;
  const normTerm = normalizeForSearch(searchTerm);
  return missingApps.filter(
    (app) => app.searchHaystack.includes(searchTerm) || (normTerm && app.searchNorm.includes(normTerm))
  );
}

function updateCategoryDropdown(searchedApps) {
  if (!DOM.categoryDropdownMenu) return;

  const counts = new Map();
  for (const app of searchedApps) {
    counts.set(app.category, (counts.get(app.category) || 0) + 1);
  }

  const sortedCategories = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  if (categoryFilter !== "all" && !counts.has(categoryFilter)) {
    categoryFilter = "all";
  }

  const items = [
    `<button type="button" class="dropdown-item${categoryFilter === "all" ? " active" : ""}" role="menuitem" data-category="all"><span>All Categories</span><span class="category-item-count">${searchedApps.length}</span></button>`,
    ...sortedCategories.map(
      ([cat, count]) =>
        `<button type="button" class="dropdown-item${categoryFilter === cat ? " active" : ""}" role="menuitem" data-category="${escapeHtml(cat)}"><span>${escapeHtml(cat)}</span><span class="category-item-count">${count}</span></button>`
    ),
  ];

  DOM.categoryDropdownMenu.innerHTML = items.join("");

  if (DOM.categoryDropdownLabel) {
    DOM.categoryDropdownLabel.textContent = categoryFilter === "all" ? "All Categories" : categoryFilter;
  }
  if (DOM.categoryDropdownCount) {
    DOM.categoryDropdownCount.textContent =
      categoryFilter === "all" ? String(searchedApps.length) : String(counts.get(categoryFilter) || 0);
  }
  if (DOM.clearCategoryFilter) {
    DOM.clearCategoryFilter.hidden = categoryFilter === "all";
  }
}

function applyFiltersAndRender() {
  const searchedApps = getSearchedApps();
  updateCategoryDropdown(searchedApps);

  filteredApps =
    categoryFilter === "all" ? [...searchedApps] : searchedApps.filter((app) => app.category === categoryFilter);

  if (sortMode === "playstore") {
    filteredApps.sort((a, b) => b.installs - a.installs || b.patchCount - a.patchCount || a.name.localeCompare(b.name));
  } else if (sortMode === "patches") {
    filteredApps.sort((a, b) => b.patchCount - a.patchCount || b.installs - a.installs || a.name.localeCompare(b.name));
  } else {
    filteredApps.sort((a, b) => a.name.localeCompare(b.name));
  }

  renderedCount = 0;
  if (DOM.builds) DOM.builds.innerHTML = "";
  renderNextBatch();
}

function createAppCardElement(app) {
  const card = document.createElement("div");
  card.className = "build-card app-card";

  const formattedInstalls = formatPlayStoreInstalls(app.installs);
  const playBadgeHtml = formattedInstalls
    ? `<a href="https://play.google.com/store/apps/details?id=${encodeURIComponent(app.packageName)}" class="play-store-badge" target="_blank" rel="noopener noreferrer" title="View ${escapeHtml(app.name)} on Google Play (${formattedInstalls} installs)" onclick="event.stopPropagation()"><img src="${PLAY_STORE_ICON_URL}" alt="Google Play" loading="lazy"><span>${formattedInstalls}</span></a>`
    : "";

  const iconHtml = app.iconUrl
    ? `<img src="${escapeHtml(app.iconUrl)}" alt="${escapeHtml(app.name)} icon" class="app-icon" loading="lazy" onerror="this.style.display='none'">`
    : "";

  const issueTitle = `[App Request] ${app.name} (${app.packageName})`;
  const issueBody = `App Name: ${app.name}\nPackage Name: ${app.packageName}\nCategory: ${app.category}\nAvailable Patches: ${app.patchCount}`;
  const requestUrl = `${ISSUE_BASE_URL}?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;

  const bundlesHtml = app.bundleGroups
    .map((group) => {
      const repoUrl = group.source === "github" && group.repo ? `https://github.com/${group.repo}` : "";
      const headerTitle = repoUrl
        ? `<a href="${escapeHtml(repoUrl)}" class="missing-bundle-name" target="_blank" rel="noopener noreferrer">${escapeHtml(group.name)}</a>`
        : `<span class="missing-bundle-name">${escapeHtml(group.name)}</span>`;

      const patchesHtml = group.patches
        .map(
          (p) => `
          <div class="missing-patch-item">
            <div class="missing-patch-top">
              <span class="missing-patch-name">${escapeHtml(p.name)}</span>
              <span class="missing-patch-badge${p.isDefault ? " is-default" : ""}">${p.isDefault ? "Default" : "Optional"}</span>
            </div>
            ${p.description ? `<p class="missing-patch-desc">${escapeHtml(p.description)}</p>` : ""}
          </div>`
        )
        .join("");

      return `
        <div class="missing-bundle-group">
          <div class="missing-bundle-header">
            ${headerTitle}
            <span class="missing-bundle-count">${group.patches.length} patch${group.patches.length === 1 ? "" : "es"}</span>
          </div>
          <div class="missing-patch-list">${patchesHtml}</div>
        </div>`;
    })
    .join("");

  card.innerHTML = `
    <div class="app-card-summary" role="button" tabindex="0" aria-expanded="false">
      <div style="display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1;">
        ${iconHtml}
        <div class="app-title-group">
          <span class="app-name">${escapeHtml(app.name)}</span>
          <div class="missing-app-meta">
            <span class="missing-pkg">${escapeHtml(app.packageName)}</span>
            <span class="missing-category-tag">${escapeHtml(app.category)}</span>
          </div>
        </div>
      </div>
      <div class="app-badge-group">
        ${playBadgeHtml}
        <span class="patch-count-badge">${app.patchCount} patch${app.patchCount === 1 ? "" : "es"}</span>
        <svg class="app-card-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
    </div>
    <div class="app-card-body-wrapper">
      <div class="app-card-body">
        <div class="app-card-body-inner">
          ${app.description ? `<p class="missing-app-desc">${escapeHtml(app.description)}</p>` : ""}
          <div class="missing-patches-header">
            <span class="missing-patches-title">Available Patches (${app.patchCount})</span>
            <a href="${escapeHtml(requestUrl)}" class="missing-request-btn" target="_blank" rel="noopener noreferrer">Request Patch &rarr;</a>
          </div>
          ${bundlesHtml}
        </div>
      </div>
    </div>`;

  return card;
}

function renderNextBatch() {
  if (!DOM.builds) return;

  if (filteredApps.length === 0) {
    DOM.builds.innerHTML = '<div class="empty-state"><p>No matching missing apps found.</p></div>';
    if (DOM.loadMoreWrap) DOM.loadMoreWrap.hidden = true;
    if (DOM.catalogCountText) DOM.catalogCountText.textContent = "Showing 0 apps";
    return;
  }

  const nextEnd = Math.min(renderedCount + PAGE_BATCH_SIZE, filteredApps.length);
  const fragment = document.createDocumentFragment();
  for (let i = renderedCount; i < nextEnd; i++) {
    fragment.appendChild(createAppCardElement(filteredApps[i]));
  }
  DOM.builds.appendChild(fragment);
  renderedCount = nextEnd;

  const remaining = filteredApps.length - renderedCount;
  if (DOM.loadMoreWrap && DOM.loadMoreBtn) {
    DOM.loadMoreWrap.hidden = remaining <= 0;
    if (remaining > 0) {
      DOM.loadMoreBtn.textContent = `Load more (${remaining} remaining)`;
    }
  }

  if (DOM.catalogCountText) {
    DOM.catalogCountText.textContent =
      renderedCount < filteredApps.length
        ? `Showing ${renderedCount} of ${filteredApps.length} requestable apps`
        : `Showing ${filteredApps.length} requestable app${filteredApps.length === 1 ? "" : "s"}`;
  }
}

async function initMissingPage() {
  checkForNewSiteVersion();
  initDOM();
  setupTheme();
  setupSortMenu();
  setupEventListeners();

  try {
    setStatusPill("checking", "Loading patchable apps...");
    const [dataResp, bundlesResp] = await Promise.all([fetch(DATA_URL), fetch(BUNDLES_URL)]);
    if (!dataResp.ok) throw new Error(`Failed to load NullStore catalog (${dataResp.status})`);
    if (!bundlesResp.ok) throw new Error(`Failed to load awesome-morphe bundles (${bundlesResp.status})`);

    const [nullStoreData, bundlesData] = await Promise.all([dataResp.json(), bundlesResp.json()]);
    missingApps = buildMissingApps(nullStoreData, bundlesData);

    if (DOM.loading) DOM.loading.style.display = "none";
    setStatusPill("success", `${missingApps.length.toLocaleString()} requestable apps`);
    applyFiltersAndRender();
  } catch (err) {
    console.error("Failed to load missing apps:", err);
    setStatusPill("error", "Failed to load data");
    if (DOM.loading) DOM.loading.style.display = "none";
    if (DOM.error) {
      DOM.error.style.display = "block";
      DOM.error.textContent = `Failed to load data: ${err.message}`;
    }
  }
}

document.addEventListener("DOMContentLoaded", initMissingPage);
