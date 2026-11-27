/* ------------------------------- cart page ------------------------------ */
(function () {
  const VESPER = window.VESPER;
  if (!VESPER) return;

  const $ = VESPER.$;
  const escapeHTML = VESPER.escapeHTML;
  const money = VESPER.money;
  let bound = false;

  function renderEmpty() {
    const mount = $("#cart-content");
    if (!mount) return;
    mount.innerHTML = `<div class="cart-empty reveal">
      <h2>Your cart is empty.</h2>
      <p>Nothing to see here but dust. Go cause some trouble.</p>
      <a class="btn btn--primary" href="index.html">Continue shopping</a>
    </div>`;
  }

  function render() {
    const mount = $("#cart-content");
    if (!mount) return;

    const cart = VESPER.getCart();
    if (!cart.length) {
      renderEmpty();
      return;
    }

    const lines = cart
      .map(function (line, index) {
        const product = VESPER.getProduct(line.id);
        if (!product) return "";
        return `<div class="cart-line">
          <a href="product.html?id=${encodeURIComponent(product.id)}"><img src="${product.images[0]}" alt="${escapeHTML(product.name)}" /></a>
          <div>
            <a class="cart-line__title" href="product.html?id=${encodeURIComponent(product.id)}">${escapeHTML(product.name)}</a>
            <div class="cart-line__meta"><a class="cart-line__tag" href="index.html?category=${encodeURIComponent(product.category)}">${escapeHTML(VESPER.categoryLabel(product.category))}</a><span>${escapeHTML(line.color)}</span><span>Size ${escapeHTML(line.size)}</span></div>
            <div class="qty-control">
              <button type="button" data-action="decrease" data-index="${index}" aria-label="Decrease quantity">−</button>
              <input type="number" value="${Number(line.qty)}" min="1" max="10" data-index="${index}" aria-label="Quantity for ${escapeHTML(product.name)}" />
              <button type="button" data-action="increase" data-index="${index}" aria-label="Increase quantity">+</button>
            </div>
            <button class="remove-line" type="button" data-action="remove" data-index="${index}">Remove</button>
          </div>
          <span class="cart-line__price">${money(product.price * Number(line.qty))}</span>
        </div>`;
      })
      .join("");

    const subtotal = VESPER.cartSubtotal();
    const shipping = subtotal >= 100 ? 0 : 8;
    const total = subtotal + shipping;

    mount.innerHTML = `<div class="cart-layout reveal">
      <div class="cart-lines">${lines}</div>
      <aside class="summary">
        <h2>Order summary</h2>
        <div class="summary-row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
        <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? "Free" : money(shipping)}</span></div>
        <div class="summary-row summary-row--total"><span>Total</span><span>${money(total)}</span></div>
        <p>${shipping === 0 ? "You've unlocked free shipping." : "Add " + money(100 - subtotal) + " more for free shipping."}</p>
        <button class="btn btn--primary btn--full" type="button" id="checkout-button">Checkout</button>
        <a class="btn btn--outline btn--full" href="index.html" style="margin-top:10px">Continue shopping</a>
      </aside>
    </div>`;

    if (!bound) {
      bind();
      bound = true;
    }
  }

  function bind() {
    const mount = $("#cart-content");
    if (!mount) return;

    mount.addEventListener("click", function (event) {
      if (event.target.closest("#checkout-button")) {
        VESPER.toast("Checkout isn't connected in this demo storefront.");
        return;
      }

      const button = event.target.closest("[data-action]");
      if (!button) return;
      const index = Number(button.getAttribute("data-index"));
      const cart = VESPER.getCart();
      if (!cart[index]) return;
      const action = button.getAttribute("data-action");

      if (action === "increase") VESPER.updateCartItem(index, Math.min(10, Number(cart[index].qty) + 1));
      if (action === "decrease") VESPER.updateCartItem(index, Math.max(0, Number(cart[index].qty) - 1));
      if (action === "remove") VESPER.removeCartItem(index);
      render();
    });

    mount.addEventListener("change", function (event) {
      const input = event.target;
      if (input.tagName !== "INPUT" || !input.hasAttribute("data-index")) return;
      const index = Number(input.getAttribute("data-index"));
      let qty = parseInt(input.value, 10);
      if (!Number.isFinite(qty) || qty < 1) qty = 1;
      if (qty > 10) qty = 10;
      VESPER.updateCartItem(index, qty);
      render();
    });
  }

  function init() {
    VESPER.catalogReady.then(render);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
