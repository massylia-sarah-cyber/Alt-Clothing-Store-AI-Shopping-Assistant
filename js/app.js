/* --------------------------------------------------------------------------
   VESPER — shared UI, cart and demo authentication
   There is no backend. Cart and accounts are stored in localStorage only.
--------------------------------------------------------------------------- */
(function () {
  const VESPER = (window.VESPER = window.VESPER || {});

  const CART_KEY = "vesper_cart";
  const USERS_KEY = "vesper_users";
  const USER_KEY = "vesper_current_user";

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function money(value) {
    return VESPER.formatPrice(value);
  }

  function param(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /* ------------------------------- cart --------------------------------- */
  function readJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* Storage can be unavailable in private mode — the UI still works. */
    }
  }

  VESPER.getCart = function () {
    const cart = readJSON(CART_KEY, []);
    return Array.isArray(cart) ? cart : [];
  };

  VESPER.saveCart = function (cart) {
    writeJSON(CART_KEY, cart);
    VESPER.updateCartBadge();
  };

  VESPER.addToCart = function (item) {
    const cart = VESPER.getCart();
    const size = item.size || (VESPER.getProduct(item.id) || {}).sizes?.[0] || "One size";
    const color = item.color || (VESPER.getProduct(item.id) || {}).colors?.[0]?.name || "Default";
    const qty = Math.max(1, Number(item.qty) || 1);
    const existing = cart.find(
      (line) => line.id === item.id && line.size === size && line.color === color
    );

    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({ id: item.id, size: size, color: color, qty: qty });
    }

    VESPER.saveCart(cart);
    const product = VESPER.getProduct(item.id);
    VESPER.toast(product ? `${product.name} added to your cart` : "Claimed — added to your cart", "success");
    return cart;
  };

  VESPER.updateCartItem = function (index, qty) {
    const cart = VESPER.getCart();
    if (!cart[index]) return;
    if (qty <= 0) {
      cart.splice(index, 1);
    } else {
      cart[index].qty = qty;
    }
    VESPER.saveCart(cart);
  };

  VESPER.removeCartItem = function (index) {
    const cart = VESPER.getCart();
    if (!cart[index]) return;
    cart.splice(index, 1);
    VESPER.saveCart(cart);
    VESPER.toast("Item removed from your cart");
  };

  VESPER.clearCart = function () {
    VESPER.saveCart([]);
  };

  VESPER.cartCount = function () {
    return VESPER.getCart().reduce((total, line) => total + Number(line.qty || 0), 0);
  };

  VESPER.cartSubtotal = function () {
    return VESPER.getCart().reduce((total, line) => {
      const product = VESPER.getProduct(line.id);
      return total + (product ? product.price * Number(line.qty || 0) : 0);
    }, 0);
  };

  VESPER.updateCartBadge = function () {
    const badges = $$("[data-cart-count]");
    const count = VESPER.cartCount();
    badges.forEach((badge) => {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.classList.toggle("is-visible", count > 0);
    });
  };

  /* -------------------------- demo authentication ----------------------- */
  /* NOTE: localStorage auth is for a UI demo only, never for production. */
  VESPER.getUsers = function () {
    const users = readJSON(USERS_KEY, []);
    return Array.isArray(users) ? users : [];
  };

  VESPER.getCurrentUser = function () {
    return readJSON(USER_KEY, null);
  };

  VESPER.registerUser = function (details) {
    const email = String(details.email || "").trim().toLowerCase();
    const users = VESPER.getUsers();

    if (users.some((user) => user.email === email)) {
      return { ok: false, error: "An account with that email already exists." };
    }

    const user = {
      firstName: String(details.firstName || "").trim(),
      lastName: String(details.lastName || "").trim(),
      email: email,
      password: details.password,
    };
    users.push(user);
    writeJSON(USERS_KEY, users);
    writeJSON(USER_KEY, user);
    return { ok: true, user: user };
  };

  VESPER.loginUser = function (email, password) {
    const normalized = String(email || "").trim().toLowerCase();
    const user = VESPER.getUsers().find(
      (entry) => entry.email === normalized && entry.password === password
    );

    if (!user) {
      return {
        ok: false,
        error: "We couldn't find an account with that email and password.",
      };
    }

    writeJSON(USER_KEY, user);
    return { ok: true, user: user };
  };

  VESPER.logoutUser = function () {
    try {
      window.localStorage.removeItem(USER_KEY);
    } catch (error) {
      /* ignore */
    }
    VESPER.toast("You've been signed out");
    window.setTimeout(function () {
      window.location.href = "index.html";
    }, 450);
  };

  /* -------------------------------- toast ------------------------------- */
  VESPER.toast = function (message, type) {
    let container = $("#toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "toast" + (type ? " toast--" + type : "");
    toast.innerHTML =
      '<span class="toast__dot"></span><span>' +
      escapeHTML(message) +
      "</span>" +
      '<button class="toast__close" aria-label="Dismiss">&times;</button>';
    container.appendChild(toast);

    const dismiss = function () {
      toast.classList.add("is-leaving");
      window.setTimeout(function () {
        toast.remove();
      }, 250);
    };

    toast.querySelector(".toast__close").addEventListener("click", dismiss);
    window.setTimeout(dismiss, 3600);
  };

  /* ----------------------------- header --------------------------------- */
  function accountMarkup() {
    const user = VESPER.getCurrentUser();
    if (!user) {
      return '<a class="icon-btn" href="login.html" aria-label="Account">' + iconUser() + "</a>";
    }

    const initials = escapeHTML(
      ((user.firstName || "M").charAt(0) + (user.lastName || "").charAt(0)).toUpperCase()
    );
    return (
      '<div class="account-wrap">' +
      '<button class="icon-btn account-trigger" type="button" data-action="account" aria-label="Account menu" aria-expanded="false">' +
      '<span class="account-avatar">' +
      initials +
      "</span></button>" +
      '<div class="account-menu" id="account-menu" hidden>' +
      '<span class="account-menu__label">Signed in as</span>' +
      '<strong>' +
      escapeHTML(user.firstName || user.email) +
      "</strong>" +
      '<button type="button" class="text-button" data-action="logout">Sign out</button>' +
      "</div></div>"
    );
  }

  function iconSearch() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m16 16 4.5 4.5"></path></svg>';
  }
  function iconUser() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4.5 20c1.2-3.5 4-5.2 7.5-5.2s6.3 1.7 7.5 5.2"></path></svg>';
  }
  function iconBag() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"></path><path d="M9 9V6a3 3 0 0 1 6 0v3"></path></svg>';
  }
  function iconMenu() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"></path></svg>';
  }
  function iconClose() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg>';
  }

  function renderHeader() {
    const mount = $("#site-header");
    if (!mount) return;

    mount.innerHTML = `
      <div class="announcement">
        <span>Free shipping over $100 ✦ New drop: Nocturne ✦ Wear your shadows</span>
        <span class="announcement__secondary">Alternative clothing for the after-dark hours — <a href="index.html#new-arrivals">shop the drop</a></span>
      </div>
      <header class="site-header" id="site-header-main">
        <div class="container header-inner">
          <button class="icon-btn mobile-toggle" type="button" data-action="menu" aria-label="Open menu" aria-expanded="false">${iconMenu()}</button>
          <a class="logo" href="index.html" aria-label="VESPER home">VESPER<span>.</span></a>
          <nav class="main-nav" aria-label="Main navigation">
            <a href="index.html">Home</a>
            <a href="index.html?category=new">New arrivals</a>
            <a href="index.html?category=men">Men</a>
            <a href="index.html?category=women">Women</a>
            <a href="index.html?category=accessories">Accessories</a>
            <a href="index.html?category=shoes">Shoes</a>
          </nav>
          <div class="header-actions">
            <button class="icon-btn" type="button" data-action="search" aria-label="Search">${iconSearch()}</button>
            ${accountMarkup()}
            <a class="icon-btn bag-link" href="cart.html" aria-label="Shopping cart">
              ${iconBag()}
              <span class="cart-count" data-cart-count>0</span>
            </a>
          </div>
        </div>
        <nav class="mobile-nav" id="mobile-nav" aria-label="Mobile navigation" hidden>
          <a href="index.html">Home</a>
          <a href="index.html?category=new">New arrivals</a>
          <a href="index.html?category=men">Men</a>
          <a href="index.html?category=women">Women</a>
          <a href="index.html?category=accessories">Accessories</a>
          <a href="index.html?category=shoes">Shoes</a>
          <a href="login.html">Account</a>
        </nav>
      </header>
      <div class="search-overlay" id="search-overlay" hidden>
        <div class="search-overlay__bar container">
          <span class="search-overlay__icon">${iconSearch()}</span>
          <input id="search-input" type="search" placeholder="Search for something..." aria-label="Search products" autocomplete="off" />
          <button class="icon-btn" type="button" data-action="close-search" aria-label="Close search">${iconClose()}</button>
        </div>
        <div class="search-overlay__results container" id="search-results"></div>
      </div>`;

    VESPER.updateCartBadge();
    initHeaderEvents();
  }

  function initHeaderEvents() {
    const overlay = $("#search-overlay");
    const input = $("#search-input");
    const results = $("#search-results");
    const mobileNav = $("#mobile-nav");
    const menuToggle = $("[data-action='menu']");

    function closeOverlay() {
      if (!overlay) return;
      overlay.hidden = true;
      document.body.classList.remove("no-scroll");
    }

    function openOverlay() {
      if (!overlay) return;
      overlay.hidden = false;
      document.body.classList.add("no-scroll");
      renderSearchResults("");
      if (input) window.setTimeout(() => input.focus(), 30);
    }

    let searchRequest = 0;

    function renderSearchResults(query) {
      if (!results) return;
      const term = String(query || "").trim();
      const requestId = ++searchRequest;

      VESPER.searchProducts(term, 8)
        .then(function (matches) {
          if (requestId !== searchRequest) return;

          if (!matches.length) {
            results.innerHTML =
              '<p class="search-empty">No matches for “' + escapeHTML(query) + '”. Try “leather”, “lace” or “boots”.</p>';
            return;
          }

          results.innerHTML =
            '<p class="search-label">' +
            (term ? "Results from the database" : "Popular in the dark") +
            "</p>" +
            matches
              .map(function (product) {
                return `<a class="search-result" href="product.html?id=${encodeURIComponent(product.id)}">
                  <img src="${product.images[0]}" alt="${escapeHTML(product.name)}" loading="lazy" />
                  <span class="search-result__text">
                    <strong>${escapeHTML(product.name)}</strong>
                    <small>${escapeHTML(product.type)} · ${escapeHTML(product.category)}</small>
                  </span>
                  <span class="search-result__price">${money(product.price)}</span>
                </a>`;
              })
              .join("");
        })
        .catch(function () {
          if (requestId !== searchRequest) return;
          results.innerHTML = '<p class="search-empty">Search is unavailable right now.</p>';
        });
    }

    if (input) input.addEventListener("input", () => renderSearchResults(input.value));

    document.addEventListener("click", function (event) {
      const trigger = event.target.closest("[data-action]");
      if (!trigger) return;
      const action = trigger.getAttribute("data-action");

      if (action === "search") openOverlay();
      if (action === "close-search") closeOverlay();

      if (action === "menu" && mobileNav) {
        const open = mobileNav.hidden;
        mobileNav.hidden = !open;
        trigger.setAttribute("aria-expanded", String(open));
        document.body.classList.toggle("no-scroll", open);
      }

      if (action === "account") {
        const menu = $("#account-menu");
        if (menu) {
          const open = menu.hidden;
          menu.hidden = !open;
          trigger.setAttribute("aria-expanded", String(open));
        } else {
          window.location.href = "login.html";
        }
      }

      if (action === "logout") {
        VESPER.logoutUser();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeOverlay();
        if (mobileNav) mobileNav.hidden = true;
        document.body.classList.remove("no-scroll");
      }
    });

    if (overlay) {
      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) closeOverlay();
      });
    }
  }

  /* ------------------------------ footer -------------------------------- */
  function renderFooter() {
    const mount = $("#site-footer");
    if (!mount) return;

    mount.innerHTML = `
      <footer class="site-footer">
        <div class="container footer-grid">
          <div class="footer-brand">
            <a class="logo logo--footer" href="index.html">VESPER<span>.</span></a>
            <p>Alternative clothing for the after-dark hours. Leather, lace, hardware and things that last longer than the trend cycle.</p>
            <div class="socials" aria-label="Social media">
              <a href="#" aria-label="Instagram">IG</a>
              <a href="#" aria-label="Pinterest">P</a>
              <a href="#" aria-label="TikTok">T</a>
            </div>
          </div>
          <div class="footer-column">
            <h3>Shop</h3>
            <a href="index.html?category=new">New arrivals</a>
            <a href="index.html?category=men">Men</a>
            <a href="index.html?category=women">Women</a>
            <a href="index.html?category=accessories">Accessories</a>
            <a href="index.html?category=shoes">Shoes</a>
          </div>
          <div class="footer-column">
            <h3>Help</h3>
            <a href="cart.html">Your cart</a>
            <a href="login.html">Sign in</a>
            <a href="signup.html">Join the cult</a>
            <a href="#shipping">Shipping & returns</a>
          </div>
          <div class="footer-column">
            <h3>Visit us</h3>
            <p>18 Mercer Street<br/>New York, NY 10013</p>
            <p>Mon–Sat, 10am–7pm<br/>Sunday, 11am–5pm</p>
          </div>
        </div>
        <div class="container footer-bottom">
          <span>© 2026 VESPER Studio. All rights reserved.</span>
          <span>Demo storefront — no live checkout.</span>
        </div>
      </footer>`;
  }

  /* -------------------------- product card ------------------------------ */
  VESPER.productCard = function (product) {
    const badge = product.badge
      ? '<span class="product-card__badge" data-badge="' +
        escapeHTML(product.badge) +
        '">' +
        escapeHTML(product.badge) +
        "</span>"
      : "";
    const price = product.compareAt
      ? '<span class="price price--sale">' +
        money(product.price) +
        '</span><span class="price-compare">' +
        money(product.compareAt) +
        "</span>"
      : '<span class="price">' + money(product.price) + "</span>";
    const dots = product.colors
      .slice(0, 4)
      .map(
        (color) =>
          '<span class="color-dot" title="' +
          escapeHTML(color.name) +
          '" style="--dot:' +
          escapeHTML(color.hex) +
          '"></span>'
      )
      .join("");

    const category = product.category || "";
    const categoryName = VESPER.categoryLabel ? VESPER.categoryLabel(category) : category;
    const tag = category
      ? `<a class="product-card__tag" href="index.html?category=${encodeURIComponent(category)}" data-tag="${escapeHTML(category)}" aria-label="Show all ${escapeHTML(categoryName)} items">${escapeHTML(categoryName)}</a>`
      : "";

    return `<article class="product-card">
      <a class="product-card__media" href="product.html?id=${encodeURIComponent(product.id)}" aria-label="View ${escapeHTML(product.name)}">
        <img src="${product.images[0]}" alt="${escapeHTML(product.name)}" loading="lazy" />
        ${badge}
        <span class="product-card__view">View details</span>
      </a>
      ${tag}
      <div class="product-card__body">
        <span class="product-card__category">${escapeHTML(product.type)}</span>
        <a class="product-card__title" href="product.html?id=${encodeURIComponent(product.id)}">${escapeHTML(product.name)}</a>
        <div class="product-card__meta">${price}<span class="color-dots">${dots}</span></div>
      </div>
    </article>`;
  };

  /* ------------------------------- init --------------------------------- */
  // Reveal animations must also cover content added after DOMContentLoaded
  // (product details, search results, etc.), otherwise it stays at opacity 0.
  function observeReveals(root) {
    const items = $$(".reveal:not(.is-visible)", root || document);
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (element) { element.classList.add("is-visible"); });
      return;
    }
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    items.forEach(function (element) { observer.observe(element); });
  }

  function initReveal() {
    observeReveals(document);
  }

  function init() {
    renderHeader();
    renderFooter();
    initReveal();
  }

  VESPER.param = param;
  VESPER.observeReveals = observeReveals;
  VESPER.$ = $;
  VESPER.$$ = $$;
  VESPER.escapeHTML = escapeHTML;
  VESPER.money = money;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
