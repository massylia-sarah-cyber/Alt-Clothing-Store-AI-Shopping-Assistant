/* ------------------------------- home page ------------------------------ */
(function () {
  const VESPER = window.VESPER;
  if (!VESPER) return;

  const $ = VESPER.$;
  const escapeHTML = VESPER.escapeHTML;

  function renderCategories() {
    const mount = $("#category-grid");
    if (!mount) return;

    mount.innerHTML = VESPER.categories
      .map(
        (category) => `<a class="category-card" href="index.html?category=${category.id}">
          <img src="${category.image}" alt="${escapeHTML(category.name)} collection" loading="lazy" />
          <div class="category-card__body">
            <h3>${escapeHTML(VESPER.categoryLabel(category.id))}</h3>
            <p>${escapeHTML(category.blurb)}</p>
            <span>Shop ${escapeHTML(VESPER.categoryLabel(category.id).toLowerCase())}</span>
          </div>
        </a>`
      )
      .join("");
  }

  function matchesFilter(product, filter) {
    if (!filter || filter === "all") return true;
    if (filter === "new") return product.badge === "New" || product.featured;
    return product.category === filter;
  }

  function renderProducts(filter) {
    const mount = $("#product-grid");
    if (!mount) return;

    const visible = VESPER.products.filter((product) => matchesFilter(product, filter));
    mount.innerHTML = visible.length
      ? visible.map((product) => VESPER.productCard(product)).join("")
      : '<p style="color:var(--muted)">No products in this collection yet.</p>';

    VESPER.$$(".filter-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.getAttribute("data-filter") === (filter || "all"));
    });
  }

  const FILTERS = ["all", "new", "men", "women", "accessories", "shoes"];

  function setFilter(filter) {
    renderProducts(filter);

    const url = new URL(window.location.href);
    if (filter === "all") {
      url.searchParams.delete("category");
    } else {
      url.searchParams.set("category", filter);
    }
    window.history.replaceState({}, "", url);
  }

  function initFilters() {
    const bar = $("#product-filters");
    if (!bar) return;

    const requested = VESPER.param("category");
    setFilter(FILTERS.includes(requested) ? requested : "all");

    bar.addEventListener("click", function (event) {
      const chip = event.target.closest(".filter-chip");
      if (!chip) return;
      setFilter(chip.getAttribute("data-filter"));
    });

    const grid = $("#product-grid");
    if (grid) {
      // Clicking a tag on a product card filters the grid without reloading.
      grid.addEventListener("click", function (event) {
        const tag = event.target.closest(".product-card__tag");
        if (!tag) return;
        const filter = tag.getAttribute("data-tag");
        if (!FILTERS.includes(filter)) return;
        event.preventDefault();
        setFilter(filter);
      });
    }
  }

  function initNewsletter() {
    const form = $("#newsletter-form");
    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const input = $("#newsletter-email");
      const value = String(input.value || "").trim();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

      if (!valid) {
        VESPER.toast("Please enter a valid email address");
        input.focus();
        return;
      }

      VESPER.toast("Thanks — you're on the list!", "success");
      form.reset();
    });
  }

  function init() {
    VESPER.catalogReady.then(function () {
      renderCategories();
      initFilters();
      initNewsletter();

      if (VESPER.param("login") === "success") {
        VESPER.toast("Welcome back!", "success");
      }
      if (VESPER.param("signup") === "success") {
        VESPER.toast("Your account is ready. Welcome to VESPER.", "success");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
