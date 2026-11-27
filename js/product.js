/* ---------------------------- product detail ---------------------------- */
(function () {
  const VESPER = window.VESPER;
  if (!VESPER) return;

  const $ = VESPER.$;
  const escapeHTML = VESPER.escapeHTML;
  const money = VESPER.money;

  let product = null;
  let selectedColor = "";
  let selectedSize = "";

  function renderNotFound() {
    const detail = $("#product-detail");
    const breadcrumb = $("#breadcrumb");
    const related = $("#related-section");
    if (breadcrumb) breadcrumb.innerHTML = '<a href="index.html">Home</a><span>/</span><span>Not found</span>';
    if (detail) {
      detail.innerHTML = `<section class="not-found reveal">
        <span class="eyebrow">404</span>
        <h1>We couldn't find that piece.</h1>
        <p>It may have been moved or sold out.</p>
        <a class="btn btn--primary" href="index.html">Back to the shop</a>
      </section>`;
    }
    if (related) related.hidden = true;
    if (detail && VESPER.observeReveals) VESPER.observeReveals(detail);
  }

  function categoryLabel() {
    return VESPER.categoryLabel ? VESPER.categoryLabel(product.category) : product.category;
  }

  function renderBreadcrumb() {
    const mount = $("#breadcrumb");
    if (!mount) return;
    mount.innerHTML = `
      <a href="index.html">Home</a><span>/</span>
      <a href="index.html?category=${encodeURIComponent(product.category)}">${escapeHTML(categoryLabel())}</a><span>/</span>
      <span>${escapeHTML(product.name)}</span>`;
  }

  function priceMarkup() {
    if (product.compareAt) {
      return (
        '<span class="price price--sale">' + money(product.price) + "</span>" +
        '<span class="price-compare">' + money(product.compareAt) + "</span>"
      );
    }
    return '<span class="price">' + money(product.price) + "</span>";
  }

  function colorMarkup() {
    return product.colors
      .map(function (color) {
        const active = color.name === selectedColor ? " is-active" : "";
        return `<button class="swatch${active}" type="button" data-color="${escapeHTML(color.name)}"
          title="${escapeHTML(color.name)}" aria-label="${escapeHTML(color.name)}" aria-pressed="${color.name === selectedColor}">
          <span style="--swatch:${escapeHTML(color.hex)}"></span>
        </button>`;
      })
      .join("");
  }

  function sizeMarkup() {
    return product.sizes
      .map(function (size) {
        const active = size === selectedSize ? " is-active" : "";
        return `<button class="size-option${active}" type="button" data-size="${escapeHTML(size)}"
          aria-pressed="${size === selectedSize}">${escapeHTML(size)}</button>`;
      })
      .join("");
  }

  function renderDetail() {
    const mount = $("#product-detail");
    if (!mount) return;

    mount.innerHTML = `<div class="product-layout">
      <div class="gallery reveal">
        <div class="gallery-main"><img id="main-image" src="${product.images[0]}" alt="${escapeHTML(product.name)}" /></div>
        <div class="gallery-thumbs">
          ${product.images
            .map(
              (image, index) => `<button class="gallery-thumb${index === 0 ? " is-active" : ""}" type="button" data-index="${index}" aria-label="View image ${index + 1}">
                <img src="${image}" alt="${escapeHTML(product.name)} — view ${index + 1}" />
              </button>`
            )
            .join("")}
        </div>
      </div>

      <div class="product-info reveal">
        <span class="product-info__type">${escapeHTML(categoryLabel())} / ${escapeHTML(product.type)}</span>
        <h1>${escapeHTML(product.name)}</h1>
        <p class="product-tagline">${escapeHTML(product.tagline)}</p>
        <div class="product-price-row">${priceMarkup()}</div>
        <div class="rating">
          <span class="rating__stars" aria-hidden="true">${"★".repeat(Math.round(product.rating))}${"☆".repeat(5 - Math.round(product.rating))}</span>
          <span>${product.rating.toFixed(1)} · ${product.reviews} reviews</span>
        </div>
        <p class="product-description">${escapeHTML(product.description)}</p>

        <div class="option-block">
          <div class="option-heading"><span>Color</span><span id="color-label">${escapeHTML(selectedColor)}</span></div>
          <div class="swatches" id="swatches">${colorMarkup()}</div>
        </div>

        <div class="option-block">
          <div class="option-heading"><span>Size</span><span id="size-label">${escapeHTML(selectedSize)}</span></div>
          <div class="size-grid" id="sizes">${sizeMarkup()}</div>
        </div>

        <div class="purchase-row">
          <div class="qty-control">
            <button type="button" id="qty-minus" aria-label="Decrease quantity">−</button>
            <input type="number" id="qty-input" value="1" min="1" max="10" aria-label="Quantity" />
            <button type="button" id="qty-plus" aria-label="Increase quantity">+</button>
          </div>
          <button class="btn btn--primary" type="button" id="add-to-bag">Add to cart</button>
        </div>
        <button class="btn btn--outline buy-now" type="button" id="buy-now">Buy now</button>
        <div class="stock-note">In stock — ready to ship</div>

        <div class="accordions">
          <div class="accordion">
            <button class="accordion__trigger" type="button">Details</button>
            <div class="accordion__content"><ul>${product.details.map((line) => "<li>" + escapeHTML(line) + "</li>").join("")}</ul></div>
          </div>
          <div class="accordion">
            <button class="accordion__trigger" type="button">Materials &amp; care</button>
            <div class="accordion__content"><p>${escapeHTML(product.materials)}</p><p>${escapeHTML(product.care)}</p></div>
          </div>
          <div class="accordion">
            <button class="accordion__trigger" type="button">Shipping &amp; returns</button>
            <div class="accordion__content"><p>${escapeHTML(product.shipping)}</p></div>
          </div>
        </div>
      </div>
    </div>`;

    document.title = product.name + " — VESPER";
  }

  function quantity() {
    const input = $("#qty-input");
    let qty = parseInt(input ? input.value : "1", 10);
    if (!Number.isFinite(qty) || qty < 1) qty = 1;
    if (qty > 10) qty = 10;
    if (input) input.value = qty;
    return qty;
  }

  function cartItem() {
    return { id: product.id, size: selectedSize, color: selectedColor, qty: quantity() };
  }

  function bindDetail() {
    VESPER.$$(".gallery-thumb").forEach(function (thumb) {
      thumb.addEventListener("click", function () {
        const index = Number(thumb.getAttribute("data-index"));
        const main = $("#main-image");
        if (main && product.images[index]) main.src = product.images[index];
        VESPER.$$(".gallery-thumb").forEach((item) => item.classList.remove("is-active"));
        thumb.classList.add("is-active");
      });
    });

    const swatches = $("#swatches");
    if (swatches) {
      swatches.addEventListener("click", function (event) {
        const button = event.target.closest("[data-color]");
        if (!button) return;
        selectedColor = button.getAttribute("data-color");
        VESPER.$$(".swatch", swatches).forEach((item) => {
          const active = item === button;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        const label = $("#color-label");
        if (label) label.textContent = selectedColor;
      });
    }

    const sizes = $("#sizes");
    if (sizes) {
      sizes.addEventListener("click", function (event) {
        const button = event.target.closest("[data-size]");
        if (!button) return;
        selectedSize = button.getAttribute("data-size");
        VESPER.$$(".size-option", sizes).forEach((item) => {
          const active = item === button;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        const label = $("#size-label");
        if (label) label.textContent = selectedSize;
      });
    }

    const qtyInput = $("#qty-input");
    if (qtyInput) {
      qtyInput.addEventListener("input", quantity);
      qtyInput.addEventListener("blur", quantity);
    }
    const minus = $("#qty-minus");
    const plus = $("#qty-plus");
    if (minus) minus.addEventListener("click", function () { qtyInput.value = Math.max(1, quantity() - 1); });
    if (plus) plus.addEventListener("click", function () { qtyInput.value = Math.min(10, quantity() + 1); });

    const add = $("#add-to-bag");
    if (add) add.addEventListener("click", function () { VESPER.addToCart(cartItem()); });

    const buy = $("#buy-now");
    if (buy) {
      buy.addEventListener("click", function () {
        VESPER.addToCart(cartItem());
        window.location.href = "cart.html";
      });
    }

    VESPER.$$(".accordion__trigger").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        trigger.closest(".accordion").classList.toggle("is-open");
      });
    });
  }

  function renderRelated() {
    const mount = $("#related-grid");
    if (!mount) return;
    mount.innerHTML = VESPER.getRelated(product, 4).map((item) => VESPER.productCard(item)).join("");
  }

  function init() {
    VESPER.fetchProduct(VESPER.param("id"))
      .then(function (found) {
        product = found;
        if (!product) {
          renderNotFound();
          return;
        }

        selectedColor = product.colors[0] ? product.colors[0].name : "Default";
        selectedSize = product.sizes[0] || "One size";
        renderBreadcrumb();
        renderDetail();
        // Product info is the main content — show it immediately, don't wait
        // for a scroll-triggered animation that may never fire.
        VESPER.$$(".reveal", $("#product-detail")).forEach(function (element) {
          element.classList.add("is-visible");
        });
        bindDetail();
        renderRelated();
        if (VESPER.observeReveals) VESPER.observeReveals($("#product-page"));
      })
      .catch(function () {
        renderNotFound();
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
