async function getSectors() {
  const sectors = await fetch("/api/sectors");
  const sectorsJson = await sectors.json();

  return sectorsJson;
}

async function createDbUser(user) {
  try {
    const response = await fetch("/api/createUser", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(user),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      showPopupModal({
        title: "Inscription impossible",
        message: data.error || "Une erreur est survenue lors de la création du compte.",
        type: "error",
      });
      return { ok: false, data };
    }
    return { ok: true, data };
  } catch (err) {
    showPopupModal({
      title: "Erreur réseau",
      message: "Impossible de contacter le serveur. Vérifiez votre connexion.",
      type: "error",
    });
    return { ok: false, data: {} };
  }
}

async function getLoggedUser() {
  const raw = await fetch("/api/whoami");
  if (!raw.ok) return null;
  return await raw.json();
}

async function requireAuth() {
  const user = await getLoggedUser();
  if (!user) {
    window.location.href = "connexion.html";
    return null;
  }
  return user;
}

async function logoutUser() {
  const deconnexion = await fetch("/api/logoutUser");
  if (deconnexion.status == 200) {
    window.location.href = "index.html";
  }
}

async function updateHeaderByRole() {
  const user = await getLoggedUser();
  const navLinks = document.querySelector(".nav-links");
  const authContainer = document.getElementById("header-auth-actions");
  const currentPage = window.location.pathname.split("/").pop() || "index.html";

  if (navLinks) {
    const isOffres = currentPage === "offres.html" || currentPage === "detail-offre.html";
    if (!user) {
      navLinks.innerHTML = `
        <a href="index.html" class="nav-link ${currentPage === "index.html" ? "active" : ""}">Accueil</a>
      `;
    } else if (user.idRole === 2) {
      const isPubliees = currentPage === "recruteur-offres.html" || currentPage === "creer-annonce.html";
      navLinks.innerHTML = `
        <a href="index.html" class="nav-link ${currentPage === "index.html" ? "active" : ""}">Accueil</a>
        <a href="offres.html" class="nav-link ${isOffres ? "active" : ""}">Offres disponibles</a>
        <a href="recruteur-offres.html" class="nav-link ${isPubliees ? "active" : ""}">Offres publiées</a>
      `;
    } else {
      navLinks.innerHTML = `
        <a href="index.html" class="nav-link ${currentPage === "index.html" ? "active" : ""}">Accueil</a>
        <a href="offres.html" class="nav-link ${isOffres ? "active" : ""}">Offres disponibles</a>
        <a href="favoris.html" class="nav-link ${currentPage === "favoris.html" ? "active" : ""}">Mes favoris</a>
      `;
    }
  }

  if (authContainer && user) {
    const label = user.idRole === 2 ? `${user.firstName} ${user.familyName} (${user.company || "Recruteur"})` : `${user.firstName} ${user.familyName}`;
    const iconSvg = user.idRole === 2 ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;
    authContainer.innerHTML = `
      <a href="profil.html" class="btn btn-navy-secondary btn-sm">${iconSvg} <span>${label}</span></a>
      <button type="button" class="btn btn-danger btn-sm" onclick="logoutUser()">Déconnexion</button>
    `;
  }
}

async function populateSectorSelects() {
  for (const select of document.querySelectorAll("select[data-sectors]")) {
    const includeAll = select.dataset.sectors === "filter";
    const defaultVal = select.dataset.default || "Informatique, logiciels et services numériques (ESN)";
    select.innerHTML = "";

    if (includeAll) {
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = "Secteur : Tous";
      select.appendChild(allOpt);
    }

    let SECTORS_LIST = await getSectors();

    for (const sector of SECTORS_LIST) {
      const opt = document.createElement("option");
      opt.value = sector.idSector;
      opt.textContent = sector.name;
      if (!includeAll && sector.name === defaultVal) opt.selected = true;
      select.appendChild(opt);
    }
  }
}

function initCustomSelects() {
  document.querySelectorAll(".input-box select").forEach((select) => {
    const parentBox = select.closest(".input-box");
    const existingWrapper = parentBox.querySelector(".custom-select-wrapper");
    if (existingWrapper) existingWrapper.remove();

    select.style.display = "none";

    const wrapper = document.createElement("div");
    wrapper.className = "custom-select-wrapper";

    const trigger = document.createElement("div");
    trigger.className = "custom-select-trigger";
    const selectedOpt = select.options[select.selectedIndex] || select.options[0];
    trigger.textContent = selectedOpt ? selectedOpt.textContent : "";

    const arrow = document.createElement("span");
    arrow.className = "custom-select-arrow";
    arrow.innerHTML = "▾";

    const menu = document.createElement("div");
    menu.className = "custom-select-menu";

    Array.from(select.options).forEach((opt, idx) => {
      const item = document.createElement("div");
      item.className = "custom-select-option" + (idx === select.selectedIndex ? " selected" : "");
      item.textContent = opt.textContent;
      item.dataset.value = opt.value;

      item.addEventListener("click", (e) => {
        e.stopPropagation();
        select.selectedIndex = idx;
        trigger.textContent = opt.textContent;
        menu.querySelectorAll(".custom-select-option").forEach((el) => el.classList.remove("selected"));
        item.classList.add("selected");
        parentBox.classList.remove("select-open");
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });

      menu.appendChild(item);
    });

    if (!parentBox.dataset.selectListenerAttached) {
      parentBox.dataset.selectListenerAttached = "true";
      parentBox.addEventListener("click", (e) => {
        e.stopPropagation();
        document.querySelectorAll(".input-box.select-open").forEach((box) => {
          if (box !== parentBox) box.classList.remove("select-open");
        });
        parentBox.classList.toggle("select-open");
      });
    }

    wrapper.appendChild(trigger);
    wrapper.appendChild(arrow);
    wrapper.appendChild(menu);
    parentBox.appendChild(wrapper);
  });

  document.addEventListener("click", () => {
    document.querySelectorAll(".input-box.select-open").forEach((box) => box.classList.remove("select-open"));
  });
}

function syncCustomSelect(selectEl, value) {
  if (!selectEl) return;
  const idx = Array.from(selectEl.options).findIndex((o) => o.value === value);
  if (idx >= 0) selectEl.selectedIndex = idx;
  initCustomSelects();
}

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function initCityAutocomplete(input, onSelect) {
  if (!input || input.dataset.cityAutoBound) return;
  input.dataset.cityAutoBound = "true";

  const anchor = input.closest(".city-radius-group, .login-input-wrapper, .input-box") || input.parentElement;
  if (!anchor) return;
  anchor.classList.add("city-autocomplete-anchor");

  const menu = document.createElement("div");
  menu.className = "city-autocomplete-menu";
  anchor.appendChild(menu);

  let timer = null;

  input.addEventListener("input", () => {
    delete input.dataset.insee;
    delete input.dataset.lat;
    delete input.dataset.lon;

    const q = input.value.trim();
    if (q.length < 2) {
      menu.classList.remove("open");
      menu.innerHTML = "";
      return;
    }

    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const url = `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&fields=nom,code,codesPostaux,centre&boost=population&limit=7`;
        const res = await fetch(url);
        if (!res.ok) return;
        const communes = await res.json();
        menu.innerHTML = "";

        if (!Array.isArray(communes) || communes.length === 0) {
          menu.classList.remove("open");
          return;
        }

        communes.forEach((c) => {
          const dept = c.code ? c.code.slice(0, 2) : "";
          const cp = c.codesPostaux && c.codesPostaux[0] ? c.codesPostaux[0] : "";
          const label = dept ? `${c.nom}, ${dept}` : c.nom;
          const lat = c.centre && c.centre.coordinates ? c.centre.coordinates[1] : "";
          const lon = c.centre && c.centre.coordinates ? c.centre.coordinates[0] : "";

          const item = document.createElement("div");
          item.className = "city-autocomplete-option";
          item.innerHTML = `<span></span><span class="city-autocomplete-meta"></span>`;
          item.querySelector("span").textContent = label;
          item.querySelector(".city-autocomplete-meta").textContent = cp ? `${cp} • INSEE ${c.code}` : `INSEE ${c.code}`;

          item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            input.value = label;
            input.dataset.insee = c.code || "";
            input.dataset.lat = String(lat);
            input.dataset.lon = String(lon);
            menu.classList.remove("open");
            if (typeof onSelect === "function") onSelect({ label, insee: c.code, lat, lon });
          });

          menu.appendChild(item);
        });

        menu.classList.add("open");
      } catch (err) {
        menu.classList.remove("open");
      }
    }, 200);
  });

  document.addEventListener("click", (e) => {
    if (!anchor.contains(e.target)) {
      menu.classList.remove("open");
    }
  });
}

async function initCityAndRadiusBar() {
  const user = await getLoggedUser();
  const cityInput = document.getElementById("filter-city-input");
  const radiusRange = document.getElementById("filter-radius-range");
  const radiusBadge = document.getElementById("filter-radius-badge");
  const params = new URLSearchParams(window.location.search);

  if (cityInput) {
    const paramVille = params.get("ville");
    const paramInsee = params.get("insee");
    const paramLat = params.get("lat");
    const paramLon = params.get("lon");

    if (paramVille) {
      cityInput.value = paramVille;
      if (paramInsee) cityInput.dataset.insee = paramInsee;
      if (paramLat) cityInput.dataset.lat = paramLat;
      if (paramLon) cityInput.dataset.lon = paramLon;
      if (!paramLat && paramVille.trim().length >= 2) {
        try {
          const geoRes = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(paramVille.split(",")[0].trim())}&fields=nom,code,centre&boost=population&limit=1`);
          if (geoRes.ok) {
            const list = await geoRes.json();
            if (list[0] && list[0].centre) {
              cityInput.dataset.insee = list[0].code || "";
              cityInput.dataset.lat = String(list[0].centre.coordinates[1]);
              cityInput.dataset.lon = String(list[0].centre.coordinates[0]);
            }
          }
        } catch (e) {}
      }
    } else if (user && user.city) {
      cityInput.placeholder = `Ville (ex: ${user.city})`;
    }

    initCityAutocomplete(cityInput, () => {
      if (typeof filterStaticOfferCards === "function") filterStaticOfferCards();
    });

    cityInput.addEventListener("input", () => {
      if (typeof filterStaticOfferCards === "function") filterStaticOfferCards();
    });

    const heroForm = cityInput.closest("form.search-filter-bar");
    if (heroForm) {
      heroForm.addEventListener("submit", () => {
        ["insee", "lat", "lon"].forEach((key) => {
          let hidden = heroForm.querySelector(`input[name="${key}"]`);
          const val = cityInput.dataset[key] || "";
          if (val) {
            if (!hidden) {
              hidden = document.createElement("input");
              hidden.type = "hidden";
              hidden.name = key;
              heroForm.appendChild(hidden);
            }
            hidden.value = val;
          } else if (hidden) {
            hidden.remove();
          }
        });
      });
    }
  }

  if (radiusRange && radiusBadge) {
    const paramRayon = params.get("rayon");
    if (paramRayon !== null) {
      radiusRange.value = paramRayon;
    } else if (user && user.radius !== undefined) {
      radiusRange.value = user.radius;
    }
    radiusBadge.textContent = `+${radiusRange.value} km`;
    radiusRange.addEventListener("input", () => {
      radiusBadge.textContent = `+${radiusRange.value} km`;
      if (typeof filterStaticOfferCards === "function") filterStaticOfferCards();
    });
  }
}

let cardPendingDelete = null;

function openDeleteModal(btn) {
  cardPendingDelete = btn.closest(".offer-card");
  const roleTitle = cardPendingDelete ? cardPendingDelete.querySelector(".offer-card-role")?.textContent : "cette offre";
  const modal = document.getElementById("delete-confirm-modal");
  const label = document.getElementById("delete-offer-name");
  if (label) label.textContent = roleTitle;
  if (modal) modal.classList.add("open");
}

function closeDeleteModal() {
  cardPendingDelete = null;
  const modal = document.getElementById("delete-confirm-modal");
  if (modal) modal.classList.remove("open");
}

async function confirmDeleteOffer() {
  if (cardPendingDelete) {
    const idOffre = cardPendingDelete.dataset.id;
    if (idOffre) {
      try {
        const res = await fetch(`/api/offres/${encodeURIComponent(idOffre)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          closeDeleteModal();
          showPopupModal({
            title: "Suppression impossible",
            message: err.error || "Impossible de supprimer cette offre.",
            type: "error",
          });
          return;
        }
      } catch (err) {
        closeDeleteModal();
        showPopupModal({
          title: "Erreur réseau",
          message: "Impossible de joindre le serveur pour supprimer l'offre.",
          type: "error",
        });
        return;
      }
    }
    cardPendingDelete.remove();
  }
  closeDeleteModal();
}

async function toggleFavoriteAPI(btn, idOffre) {
  const heart = btn.querySelector(".heart-icon");
  const countEl = btn.querySelector(".like-count");
  const wasActive = btn.classList.contains("active");

  if (idOffre) {
    try {
      const res = await fetch(`/api/favoris/${encodeURIComponent(idOffre)}`, {
        method: wasActive ? "DELETE" : "POST",
      });
      if (res.status === 401) {
        showPopupModal({
          title: "Connexion requise",
          message: "Connectez-vous pour enregistrer des offres en favoris.",
          type: "info",
          onConfirm: () => {
            window.location.href = "connexion.html";
          },
        });
        return;
      }
      if (!res.ok) {
        showPopupModal({
          title: "Erreur",
          message: "Impossible de mettre à jour vos favoris pour le moment.",
          type: "error",
        });
        return;
      }
    } catch (err) {
      showPopupModal({
        title: "Erreur réseau",
        message: "Impossible de contacter le serveur.",
        type: "error",
      });
      return;
    }
  }

  const isActive = btn.classList.toggle("active");
  if (heart) heart.innerHTML = isActive ? HEART_SVG_FILLED : HEART_SVG_OUTLINE;
  if (countEl) {
    const current = parseInt(countEl.textContent, 10) || 0;
    countEl.textContent = isActive ? current + 1 : Math.max(0, current - 1);
  }
  updateFavoritesCounters();
}

const HEART_SVG_OUTLINE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
const HEART_SVG_FILLED = `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;

function updateFavoritesCounters() {
  const tabAll = document.getElementById("fav-tab-all");
  const tabAlt = document.getElementById("fav-tab-alt");
  const tabStage = document.getElementById("fav-tab-stage");
  if (!tabAll && !tabAlt && !tabStage) return;

  let totalCount = 0;
  let altCount = 0;
  let stageCount = 0;

  document.querySelectorAll(".offers-grid .offer-card").forEach((card) => {
    const favBtn = card.querySelector(".offer-card-fav-btn");
    const badge = card.querySelector(".offer-card-type-badge");
    const isFav = favBtn && favBtn.classList.contains("active");

    if (isFav) {
      totalCount++;
      const typeText = badge ? badge.textContent.trim().toLowerCase() : "";
      if (typeText.includes("alternance")) {
        altCount++;
      } else if (typeText.includes("stage")) {
        stageCount++;
      }
    }
  });

  if (tabAll) tabAll.textContent = `Tout (${totalCount})`;
  if (tabAlt) tabAlt.textContent = `Alternances (${altCount})`;
  if (tabStage) tabStage.textContent = `Stages (${stageCount})`;

  const subtitle = document.getElementById("fav-page-subtitle");
  if (subtitle) {
    const plural = totalCount > 1 ? "s" : "";
    subtitle.textContent = `${totalCount} offre${plural} sauvegardée${plural} dans votre liste de favoris`;
  }
}

let activeFavTabFilter = "";

function setFavoriteTabFilter(contractType, btnEl) {
  activeFavTabFilter = contractType.toLowerCase();
  document.querySelectorAll(".search-filter-bar .filter-tab-btn").forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  filterFavoriteCards();
}

function filterFavoriteCards() {
  const searchInput = document.getElementById("fav-search-input");
  const q = searchInput ? searchInput.value.trim().toLowerCase() : "";

  document.querySelectorAll(".offers-grid .offer-card").forEach((card) => {
    const text = card.textContent.toLowerCase();
    const badge = card.querySelector(".offer-card-type-badge");
    const cardContract = badge ? badge.textContent.trim().toLowerCase() : "";

    const matchQ = !q || text.includes(q);
    const matchTab = !activeFavTabFilter || cardContract === activeFavTabFilter;
    card.style.display = matchQ && matchTab ? "" : "none";
  });
}

function createOfferCardHTML(offre) {
  const grid = document.querySelector(".offers-grid");
  if (!grid) return null;

  const contractLabel = offre.typeContrat === 1 ? "Alternance" : offre.typeContrat === 2 ? "Stage" : offre.typeContrat || "Alternance";
  const rawWebsite = offre.websiteDomain || offre.website || "";
  let domain = rawWebsite;
  try {
    if (rawWebsite.startsWith("http")) domain = new URL(rawWebsite).hostname;
  } catch (e) {}

  const companyName = offre.entreprise || offre.company || "";
  const isFav = Boolean(offre.isFavorite);
  const isRecruiterView = Boolean(grid.querySelector(".offer-card-add"));

  const card = document.createElement("article");
  card.className = "offer-card";
  card.dataset.id = offre.idOffre ?? "";
  card.dataset.sectorId = offre.idSector ?? "";
  card.dataset.sectorName = offre.sectorName || "";
  card.dataset.insee = offre.cityInsee || "";
  card.dataset.lat = offre.cityLat ?? "";
  card.dataset.lon = offre.cityLon ?? "";
  card.innerHTML = `
    <div class="offer-card-cover">
      <span class="offer-card-type-badge"></span>
      ${
        isRecruiterView
          ? `<span class="offer-card-status-dot">● Publiée</span>`
          : `<button type="button" class="offer-card-fav-btn${isFav ? " active" : ""}">
              <span class="heart-icon">${isFav ? HEART_SVG_FILLED : HEART_SVG_OUTLINE}</span>
              <span class="like-count">${offre.likes || 0}</span>
            </button>`
      }
      <div class="offer-card-logo">
        <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128" alt="" />
      </div>
    </div>
    <h3 class="offer-card-company"></h3>
    <p class="offer-card-role"></p>
    <p class="offer-card-city"></p>
    ${
      isRecruiterView
        ? `<div class="offer-card-actions-group">
            <a href="detail-offre.html?id=${encodeURIComponent(offre.idOffre ?? "")}" class="btn btn-primary-light offer-card-action">Voir</a>
            <a href="creer-annonce.html?edit=${encodeURIComponent(offre.idOffre ?? "")}" class="btn btn-outline offer-card-action">Modifier</a>
            <button type="button" class="btn btn-danger offer-card-action" onclick="openDeleteModal(this)">Suppr.</button>
          </div>`
        : `<a href="detail-offre.html?id=${encodeURIComponent(offre.idOffre ?? "")}" class="btn btn-primary offer-card-action">En savoir plus</a>`
    }
  `;

  card.querySelector(".offer-card-type-badge").textContent = contractLabel;
  card.querySelector(".offer-card-logo img").alt = companyName;
  card.querySelector(".offer-card-company").textContent = companyName;
  card.querySelector(".offer-card-role").textContent = offre.job || "";
  card.querySelector(".offer-card-city").textContent = offre.city || "";

  const favBtn = card.querySelector(".offer-card-fav-btn");
  if (favBtn) {
    favBtn.dataset.favBound = "true";
    favBtn.addEventListener("click", (e) => {
      e.preventDefault();
      toggleFavoriteAPI(favBtn, offre.idOffre);
    });
  }

  const addCardBtn = grid.querySelector(".offer-card-add");
  if (addCardBtn) {
    grid.insertBefore(card, addCardBtn);
  } else {
    grid.appendChild(card);
  }

  return card;
}

async function loadOffersFromAPI() {
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  const grid = document.querySelector(".offers-grid");
  if (!grid) return;

  if (
    currentPage !== "offres.html" &&
    currentPage !== "recruteur-offres.html" &&
    currentPage !== "index.html" &&
    currentPage !== "favoris.html"
  ) {
    return;
  }

  let endpoint = "/api/offres";
  if (currentPage === "recruteur-offres.html") endpoint = "/api/offres?mine=1";
  if (currentPage === "favoris.html") endpoint = "/api/favoris";

  try {
    const res = await fetch(endpoint);
    if (!res.ok) return;
    const offres = await res.json();
    if (!Array.isArray(offres)) return;

    grid.querySelectorAll(".offer-card").forEach((c) => c.remove());
    const list = currentPage === "index.html" ? offres.slice(0, 5) : offres;
    list.forEach((item) => createOfferCardHTML(item));

    if (currentPage === "offres.html") {
      const sub = document.querySelector(".page-subtitle");
      if (sub) {
        const plural = offres.length > 1 ? "s" : "";
        sub.textContent = `${offres.length} offre${plural} disponible${plural}`;
      }
    }

    if (currentPage === "index.html") {
      const pill = document.querySelector(".pill-badge.pill-blue");
      if (pill) pill.textContent = `${offres.length} offre${offres.length > 1 ? "s" : ""}`;
      const secLink = document.querySelector(".section-link");
      if (secLink) secLink.textContent = `Voir les ${offres.length} offres disponibles →`;
    }

    if (currentPage === "favoris.html") {
      updateFavoritesCounters();
    }

    if (typeof filterStaticOfferCards === "function") {
      filterStaticOfferCards();
    }
  } catch (err) {
    console.error(err);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  updateHeaderByRole();
  await populateSectorSelects();
  initCustomSelects();
  await initCityAndRadiusBar();
  ["stu-city", "rec-city", "offer-city", "p-stu-city", "p-rec-city"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) initCityAutocomplete(el);
  });
  await loadOffersFromAPI();

  document.querySelectorAll(".offer-card-fav-btn").forEach((btn) => {
    if (btn.dataset.favBound) return;
    btn.dataset.favBound = "true";
    const heart = btn.querySelector(".heart-icon");
    if (heart) {
      heart.innerHTML = btn.classList.contains("active") ? HEART_SVG_FILLED : HEART_SVG_OUTLINE;
    }

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const card = btn.closest(".offer-card");
      const idOffre = card ? card.dataset.id : new URLSearchParams(window.location.search).get("id");
      toggleFavoriteAPI(btn, idOffre);
    });
  });

  updateFavoritesCounters();

  const favSearchInput = document.getElementById("fav-search-input");
  if (favSearchInput) {
    favSearchInput.addEventListener("input", filterFavoriteCards);
  }

  const searchInput = document.getElementById("filter-search-input");
  const domainSelect = document.getElementById("filter-domain-select");
  if (domainSelect) {
    domainSelect.addEventListener("change", filterStaticOfferCards);
  }
  if (searchInput) {
    const params = new URLSearchParams(window.location.search);
    const companyParam = params.get("company") || params.get("q") || "";
    const villeParam = params.get("ville");
    const rayonParam = params.get("rayon");
    const contratParam = params.get("contrat");

    if (villeParam && document.getElementById("filter-city-input")) {
      document.getElementById("filter-city-input").value = villeParam;
    }
    if (rayonParam && document.getElementById("filter-radius-range")) {
      document.getElementById("filter-radius-range").value = rayonParam;
      if (document.getElementById("filter-radius-badge")) {
        document.getElementById("filter-radius-badge").textContent = `+${rayonParam} km`;
      }
    }
    if (contratParam && document.getElementById("filter-contract-select")) {
      syncCustomSelect(document.getElementById("filter-contract-select"), contratParam);
    }
    if (companyParam) {
      searchInput.value = companyParam;
    }
    filterStaticOfferCards();
    searchInput.addEventListener("input", filterStaticOfferCards);
  }
});

function filterStaticOfferCards() {
  const searchInput = document.getElementById("filter-search-input");
  const contractSelect = document.getElementById("filter-contract-select");
  const domainSelect = document.getElementById("filter-domain-select");
  const cityInput = document.getElementById("filter-city-input");
  const radiusRange = document.getElementById("filter-radius-range");

  const q = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const contract = contractSelect ? contractSelect.value.toLowerCase() : "";
  const sectorId = domainSelect ? domainSelect.value : "";
  const cityText = cityInput ? cityInput.value.trim().toLowerCase() : "";
  const searchInsee = cityInput ? cityInput.dataset.insee || "" : "";
  const searchLat = cityInput && cityInput.dataset.lat ? parseFloat(cityInput.dataset.lat) : NaN;
  const searchLon = cityInput && cityInput.dataset.lon ? parseFloat(cityInput.dataset.lon) : NaN;
  const radiusKm = radiusRange ? Number(radiusRange.value) : 30;

  document.querySelectorAll(".offers-grid .offer-card").forEach((card) => {
    const text = card.textContent.toLowerCase();
    const matchQ = !q || text.includes(q);
    const matchContract = !contract || text.includes(contract);
    const matchSector = !sectorId || card.dataset.sectorId === sectorId;

    let matchLocation = true;
    if (cityText) {
      const cardLat = card.dataset.lat ? parseFloat(card.dataset.lat) : NaN;
      const cardLon = card.dataset.lon ? parseFloat(card.dataset.lon) : NaN;
      const cardInsee = card.dataset.insee || "";
      const cardCityText = (card.querySelector(".offer-card-city")?.textContent || "").toLowerCase();

      if (!Number.isNaN(searchLat) && !Number.isNaN(searchLon) && !Number.isNaN(cardLat) && !Number.isNaN(cardLon)) {
        if (radiusKm === 0 && searchInsee && cardInsee) {
          matchLocation = cardInsee === searchInsee;
        } else {
          matchLocation = getDistanceKm(searchLat, searchLon, cardLat, cardLon) <= radiusKm;
        }
      } else if (searchInsee && cardInsee) {
        matchLocation = cardInsee === searchInsee;
      } else {
        const cityNameOnly = cityText.split(",")[0].trim();
        matchLocation = cardCityText.includes(cityNameOnly);
      }
    }

    card.style.display = matchQ && matchContract && matchSector && matchLocation ? "" : "none";
  });
}

async function resetStaticOfferCards() {
  const user = await getLoggedUser();
  const searchInput = document.getElementById("filter-search-input");
  const cityInput = document.getElementById("filter-city-input");
  const radiusRange = document.getElementById("filter-radius-range");
  const radiusBadge = document.getElementById("filter-radius-badge");

  if (searchInput) searchInput.value = "";
  if (cityInput) {
    cityInput.value = "";
    delete cityInput.dataset.insee;
    delete cityInput.dataset.lat;
    delete cityInput.dataset.lon;
  }
  if (radiusRange && radiusBadge) {
    radiusRange.value = 30;
    radiusBadge.textContent = "+30 km";
  }

  document.querySelectorAll(".input-box select").forEach((select) => {
    select.selectedIndex = 0;
  });
  initCustomSelects();

  window.history.replaceState({}, "", window.location.pathname);
  filterStaticOfferCards();
}

/* ==========================================================================
   Mode Sombre (Ajout isolé sans toucher au code existant)
   ========================================================================== */
const THEME_MOON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const THEME_SUN_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle("dark-mode");
  localStorage.setItem("cc_theme", isDark ? "dark" : "light");
  const btn = document.getElementById("theme-toggle-btn");
  if (btn) {
    btn.innerHTML = isDark ? THEME_SUN_SVG : THEME_MOON_SVG;
    btn.title = isDark ? "Passer en mode clair" : "Passer en mode sombre";
  }
}

(function initDarkMode() {
  const isDark = localStorage.getItem("cc_theme") === "dark";
  if (isDark) document.documentElement.classList.add("dark-mode");

  const mountButton = () => {
    if (document.getElementById("theme-toggle-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "theme-toggle-btn";
    btn.className = "theme-toggle-btn";
    btn.setAttribute("aria-label", "Basculer le mode sombre");
    btn.title = isDark ? "Passer en mode clair" : "Passer en mode sombre";
    btn.innerHTML = isDark ? THEME_SUN_SVG : THEME_MOON_SVG;
    btn.addEventListener("click", toggleDarkMode);
    document.body.appendChild(btn);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountButton);
  } else {
    mountButton();
  }
})();

function showPopupModal({ title, message, type = "error", buttonText = "Compris", onConfirm = null }) {
  let modal = document.getElementById("cc-feedback-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "cc-feedback-modal";
    modal.className = "modal-overlay";
    modal.innerHTML = `
      <div class="modal-card modal-confirm">
        <button type="button" class="modal-close-btn" id="cc-modal-close">✕</button>
        <div class="modal-status-icon" id="cc-modal-icon"></div>
        <div>
          <h2 id="cc-modal-title" style="font-size: 20px; font-weight: 800; color: var(--ui-text-dark); margin-bottom: 8px;"></h2>
          <p id="cc-modal-message" style="font-size: 14px; color: var(--ui-text-muted); line-height: 1.5;"></p>
        </div>
        <button type="button" class="btn btn-primary" id="cc-modal-ok" style="min-width: 140px; margin-top: 4px;"></button>
      </div>
    `;
    document.body.appendChild(modal);
  }

  const icons = {
    error: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  };

  const iconEl = document.getElementById("cc-modal-icon");
  iconEl.className = `modal-status-icon ${type}`;
  iconEl.innerHTML = icons[type] || icons.info;

  document.getElementById("cc-modal-title").textContent = title || "";
  document.getElementById("cc-modal-message").textContent = message || "";
  const okBtn = document.getElementById("cc-modal-ok");
  okBtn.textContent = buttonText;
  okBtn.className = type === "error" ? "btn btn-danger-solid" : type === "success" ? "btn btn-emerald" : "btn btn-primary";

  const closeModal = () => {
    modal.classList.remove("open");
    if (typeof onConfirm === "function") onConfirm();
  };

  document.getElementById("cc-modal-close").onclick = () => modal.classList.remove("open");
  okBtn.onclick = closeModal;
  modal.onclick = (e) => {
    if (e.target === modal) modal.classList.remove("open");
  };

  modal.classList.add("open");
}
