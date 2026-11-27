/* --------------------------------------------------------------------------
   VESPER — catalog data layer
   Primary source: SQLite database through server.py (/api/...).
   Fallback: generated snapshot in js/catalog-fallback.js for file:// use.
--------------------------------------------------------------------------- */
(function () {
  const VESPER = (window.VESPER = window.VESPER || {});

  const API = {
    products: "api/products",
    search: "api/search",
    product: (id) => "api/product/" + encodeURIComponent(id),
  };

  const DEFAULT_CATEGORIES = [
    {
      id: "men",
      name: "Men",
      blurb: "Leather, denim and bad intentions.",
      image: "assets/img/category-men.jpg",
    },
    {
      id: "women",
      name: "Women",
      blurb: "Lace, chains and quiet menace.",
      image: "assets/img/category-women.jpg",
    },
    {
      id: "accessories",
      name: "Hardware",
      blurb: "The sharp edges that finish it.",
      image: "assets/img/category-hardware.jpg",
    },
    {
      id: "shoes",
      name: "Shoes",
      blurb: "Built to outlast the mosh pit.",
      image: "assets/img/combat-boots.jpg",
    },
  ];

  const fallbackCatalog = window.VESPER_FALLBACK_CATALOG || null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalize(product) {
    const copy = Object.assign({}, product);

    ["details", "sizes", "colors", "images"].forEach(function (key) {
      let value = copy[key];
      if (typeof value === "string") {
        try {
          value = JSON.parse(value);
        } catch (error) {
          value = [];
        }
      }
      copy[key] = Array.isArray(value) ? value : [];
    });

    copy.featured = Boolean(copy.featured);
    copy.price = Number(copy.price) || 0;
    copy.compare_at =
      copy.compare_at === null || copy.compare_at === undefined || copy.compare_at === ""
        ? null
        : Number(copy.compare_at);
    copy.rating = Number(copy.rating) || 0;
    copy.reviews = Number(copy.reviews) || 0;
    return copy;
  }

  function searchText(product) {
    if (product.search_text) return String(product.search_text).toLowerCase();
    return [product.name, product.type, product.category, product.tagline, product.description]
      .join(" ")
      .toLowerCase();
  }

  function useFallback() {
    if (!fallbackCatalog) return;
    VESPER.categories = fallbackCatalog.categories || VESPER.categories;
    VESPER.products = (fallbackCatalog.products || []).map(normalize);
    VESPER.dataSource = "snapshot";
  }

  VESPER.categories = fallbackCatalog
    ? fallbackCatalog.categories || clone(DEFAULT_CATEGORIES)
    : clone(DEFAULT_CATEGORIES);
  VESPER.products = fallbackCatalog ? (fallbackCatalog.products || []).map(normalize) : [];
  VESPER.dataSource = fallbackCatalog ? "snapshot" : "loading";

  VESPER.catalogReady = (async function loadCatalog() {
    if (window.location.protocol === "file:") {
      useFallback();
      return VESPER.products;
    }

    try {
      const response = await fetch(API.products, { cache: "no-store" });
      if (!response.ok) throw new Error("Catalog request failed: " + response.status);
      const payload = await response.json();
      if (!Array.isArray(payload.products) || !payload.products.length) {
        throw new Error("Catalog is empty");
      }
      VESPER.products = payload.products.map(normalize);
      VESPER.categories = payload.categories || VESPER.categories;
      VESPER.dataSource = "sqlite";
      return VESPER.products;
    } catch (error) {
      console.warn("VESPER: API unavailable, using bundled catalog snapshot.", error);
      useFallback();
      return VESPER.products;
    }
  })();

  VESPER.getProduct = function (id) {
    return VESPER.products.find((product) => product.id === id) || null;
  };

  /* Customer-facing name for a category tag (the catalog calls accessories "Hardware"). */
  VESPER.categoryLabel = function (id) {
    if (id === "accessories") return "Accessories";
    const match = VESPER.categories.find((category) => category.id === id);
    return match ? match.name : String(id || "All");
  };

  VESPER.fetchProduct = async function (id) {
    if (window.location.protocol !== "file:") {
      try {
        const response = await fetch(API.product(id), { cache: "no-store" });
        if (response.ok) {
          const payload = await response.json();
          if (payload.product) return normalize(payload.product);
        }
      } catch (error) {
        /* Local filter below covers offline use. */
      }
    }
    await VESPER.catalogReady;
    return VESPER.getProduct(id);
  };

  VESPER.getRelated = function (product, limit) {
    const count = limit || 4;
    if (!product) return [];
    return VESPER.products
      .filter((item) => item.id !== product.id && item.category === product.category)
      .concat(VESPER.products.filter((item) => item.id !== product.id && item.category !== product.category))
      .slice(0, count);
  };

  VESPER.searchProducts = async function (query, limit) {
    const size = Number(limit) || 12;
    const term = String(query || "").trim();

    if (!term) {
      await VESPER.catalogReady;
      return VESPER.products.filter((product) => product.featured).slice(0, size);
    }

    if (window.location.protocol !== "file:") {
      try {
        const url = API.search + "?q=" + encodeURIComponent(term) + "&limit=" + encodeURIComponent(size);
        const response = await fetch(url, { cache: "no-store" });
        if (response.ok) {
          const payload = await response.json();
          if (Array.isArray(payload.products)) return payload.products.map(normalize);
        }
      } catch (error) {
        /* Local filter below covers offline use. */
      }
    }

    await VESPER.catalogReady;
    const words = term.toLowerCase().split(/\s+/);
    return VESPER.products.filter((product) => {
      const text = searchText(product);
      return words.every((word) => text.includes(word));
    }).slice(0, size);
  };

  VESPER.formatPrice = function (value) {
    return "$" + Number(value).toFixed(2);
  };
})();
