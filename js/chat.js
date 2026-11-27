/* --------------------------------------------------------------------------
   VESPER — site-wide AI assistant
   Live answers come from the server's /api/chat proxy (online model API).
   If no key is configured — or the page is opened with file:// — the widget
   falls back to a local helper backed by the bundled catalog.
--------------------------------------------------------------------------- */
(function () {
  const VESPER = window.VESPER;
  if (!VESPER) return;

  const escapeHTML = VESPER.escapeHTML;
  const SUGGESTIONS = [
    "Gift for my sister",
    "Show me women's leather",
    "Pieces under $100",
    "Help me pick a size",
    "Best shoes for the mosh pit",
  ];
  const GENERIC = new Set([
    "show", "me", "some", "the", "a", "an", "and", "or", "for", "with",
    "under", "below", "less", "than", "piece", "pieces", "item", "items",
    "recommend", "recommendation", "recommendations", "suggest", "suggestion",
    "suggestions", "something", "anything", "thing", "help", "pick", "choose",
    "want", "need", "get", "find", "give", "buy", "looking",
    "look", "any", "good", "best", "cheap", "budget", "dollar", "dollars",
    "bucks", "please", "hello", "hey", "hi", "what", "about", "do", "you",
    "have", "got", "tell", "like", "i", "im", "its", "this", "that", "it",
    "here", "current", "gift", "gifts", "present", "birthday", "anniversary",
    "sister", "brother", "mom", "mother", "dad", "father", "friend", "her",
    "him", "size", "sizing", "fit", "style", "men", "man", "women", "woman",
    "accessories", "accessory", "hardware", "shoes", "shoe", "ladies", "guys",
  ]);
  const FOLLOW_UPS = [
    "How can I help you?",
    "Do you want me to help you choose?",
    "Want me to narrow it down by price or style?",
  ];

  const API_BASES = ["", "http://localhost:8000", "http://127.0.0.1:8000"];
  const DIRECT_AI = { url: "https://text.pollinations.ai/openai", model: "openai" };

  let panel, log, input, statusEl, fab, sendButton, typing;
  let history = [];
  let busy = false;
  let mode = "checking";
  let suggestedOffline = false;
  let apiBase = null;
  let probing = false;
  let useDirect = false;

  /* --------------------------- rendering helpers -------------------------- */

  function formatReply(text) {
    let safe = escapeHTML(text);
    safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(
      /\[([^\]]+)\]\(product\.html\?id=([A-Za-z0-9_-]+)\)/g,
      function (match, label, id) {
        return '<a class="chat-link" href="product.html?id=' + encodeURIComponent(id) + '">' + label + "</a>";
      }
    );
    safe = safe.replace(/(^|\s)product\.html\?id=([A-Za-z0-9_-]+)/g, function (match, space, id) {
      return space + '<a class="chat-link" href="product.html?id=' + encodeURIComponent(id) + '">View piece</a>';
    });
    return safe.replace(/\n/g, "<br>");
  }

  function addMessage(role, text, note) {
    const wrap = document.createElement("div");
    wrap.className = "chat-msg chat-msg--" + (role === "user" ? "user" : "bot");

    const bubble = document.createElement("div");
    bubble.className = "chat-msg__bubble";
    bubble.innerHTML = formatReply(text);
    wrap.appendChild(bubble);

    if (note) {
      const small = document.createElement("small");
      small.className = "chat-msg__note";
      small.textContent = note;
      wrap.appendChild(small);
    }

    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
  }

  function setBusy(value) {
    busy = value;
    input.disabled = value;
    sendButton.disabled = value;
    if (value) {
      typing = document.createElement("div");
      typing.className = "chat-typing";
      typing.innerHTML = "<i></i><i></i><i></i>";
      log.appendChild(typing);
      log.scrollTop = log.scrollHeight;
    } else if (typing) {
      typing.remove();
      typing = null;
    }
  }

  function setMode(next) {
    mode = next;
    if (!statusEl) return;
    statusEl.textContent =
      next === "ai"
        ? "Live AI · online model"
        : next === "direct"
          ? "Live AI · online (direct)"
          : "Catalog helper · offline mode";
  }

  /* ------------------------------ local brain ----------------------------- */

  let followUpIndex = 0;

  function uniqueProducts(items) {
    const seen = {};
    return items.filter(function (product) {
      if (seen[product.id]) return false;
      seen[product.id] = true;
      return true;
    });
  }

  function sortPicks(items) {
    return items.slice().sort(function (a, b) {
      return Number(b.featured) - Number(a.featured) || a.price - b.price;
    });
  }

  function productLines(matches) {
    return matches.slice(0, 3).map(function (product, index) {
      return (
        (index + 1) + ". [" + product.name + "](product.html?id=" + product.id + ") — " +
        VESPER.money(product.price) + " (" + VESPER.categoryLabel(product.category) + ")"
      );
    }).join("\n");
  }

  // Every reply ends with a question. Pick one that fits what was asked.
  function followUp(query, context) {
    if (/\b(size|sizing|fit|fits|fitted|measure|measurements|sizes)\b/.test(query)) {
      return "Give me your size and I'll see if there's one that matches you.";
    }
    if (/\b(gift|gifts|present|birthday|anniversary|sister|brother|mom|mother|dad|father|friend|partner|girlfriend|boyfriend|wife|husband)\b/.test(query)) {
      return "Do you want me to help you choose — and what's their style?";
    }
    if (context && context.product) {
      return "Do you want me to help you choose between this and something else?";
    }
    const question = FOLLOW_UPS[followUpIndex % FOLLOW_UPS.length];
    followUpIndex += 1;
    return question;
  }

  function withQuestion(reply, query, context) {
    const text = String(reply || "").trim();
    if (/\?\s*$/.test(text)) return text;
    return text + (/\n/.test(text) ? "\n" : " ") + followUp(query, context);
  }

  function giftReply(query) {
    const giftWords = /\b(gift|gifts|present|birthday|anniversary)\b/;
    const recipient = /\bfor my (sister|brother|mom|mother|dad|father|friend|girlfriend|boyfriend|wife|husband|son|daughter|aunt|uncle|niece|nephew)\b/;
    if (!giftWords.test(query) && !recipient.test(query)) return null;

    let category = null;
    if (/\b(sister|mom|mother|girlfriend|wife|daughter|niece|aunt|her|she)\b/.test(query)) {
      category = "women";
    } else if (/\b(brother|dad|father|boyfriend|husband|son|nephew|uncle|him|he)\b/.test(query)) {
      category = "men";
    }

    const budget = query.match(/(?:under|below|less than|up to)\s*\$?\s*(\d{1,4})/);
    const max = budget
      ? Number(budget[1])
      : /\b(cheap|affordable|budget)\b/.test(query) ? 60 : null;

    const pool = VESPER.products.filter(function (product) {
      return max === null || product.price <= max;
    });

    let picks = category
      ? uniqueProducts(
          pool.filter(function (product) { return product.category === category; }).concat(
            pool.filter(function (product) { return product.category === "accessories"; })
          )
        )
      : pool.filter(function (product) { return product.category === "accessories"; });

    picks = sortPicks(picks);
    if (!picks.length) picks = sortPicks(pool);
    if (!picks.length) return null;

    const label = category
      ? "For a gift for " + (category === "women" ? "her" : "him") + ", I'd start with these:"
      : "For a gift, hardware is a safe bet — I'd start with these:";
    return label + "\n" + productLines(picks);
  }

  function sizeReply(query) {
    if (!/\b(size|sizes|sizing|fit|fits|fitted|measure|measurements)\b/.test(query)) return null;

    let pool = VESPER.products.filter(function (product) {
      return product.category !== "accessories" &&
        product.sizes && product.sizes.length &&
        !/one size/i.test(product.sizes.join(" "));
    });
    let category = null;
    if (/(women|woman|ladies)/.test(query)) category = "women";
    else if (/(men|man|guys)/.test(query)) category = "men";
    else if (/(shoe|boot|sneaker)/.test(query)) category = "shoes";
    if (category) {
      const narrowed = pool.filter(function (product) { return product.category === category; });
      if (narrowed.length) pool = narrowed;
    }
    if (!pool.length) return null;

    const sample = sortPicks(pool)[0];
    const intro = /^\d/.test(sample.sizes[0])
      ? "Most shoes here run whole sizes"
      : "Most clothing runs XS–XL and fits pretty true to size";
    return intro + " — [" + sample.name + "](product.html?id=" + sample.id +
      ") comes in " + sample.sizes.join(", ") +
      ". Each product page has the full size chart.";
  }

  function styleReply(query) {
    if (!/\b(outfit|styling|style|concert|mosh|festival|goth|alternative|date night|party)\b/.test(query)) return null;
    const picks = sortPicks(VESPER.products);
    if (!picks.length) return null;
    return "For that I'd build around:\n" + productLines(picks) +
      "\nTap a name to see its full look.";
  }

  function localReply(text, context) {
    const query = String(text || "").toLowerCase();
    const words = query.match(/[a-z0-9]+/g) || [];

    if (/ship|return|deliver/.test(query)) {
      return withQuestion(
        "Free shipping on orders over $100 (2–4 days), and easy returns within 30 days. Checkout itself is a demo — nothing is charged.",
        query, context
      );
    }
    if (/^(hi|hey|hello|yo)\b/.test(query)) {
      return withQuestion(
        "Hey. Ask me for men, women, accessories or shoes — or tell me a price and I'll dig something out.",
        query, context
      );
    }
    if (/^(who|what) (are|is) (you|vesper)\b/.test(query)) {
      return withQuestion(
        "VESPER is a dark alternative clothing store — men, women, accessories and shoes. I can help you find a piece from the catalog.",
        query, context
      );
    }

    const gift = giftReply(query);
    if (gift) return withQuestion(gift, query, context);

    const sizing = sizeReply(query);
    if (sizing) return withQuestion(sizing, query, context);

    const styling = styleReply(query);
    if (styling) return withQuestion(styling, query, context);

    let category = null;
    if (/women|woman|ladies/.test(query)) category = "women";
    else if (/men|man|guys/.test(query)) category = "men";
    else if (/accessor|hardware|jewel/.test(query)) category = "accessories";
    else if (/shoe|boot|sneaker/.test(query)) category = "shoes";

    const budget = query.match(/(?:under|below|less than)\s*\$?\s*(\d{1,4})/);
    const max = budget ? Number(budget[1]) : null;
    const terms = words.filter(function (word) {
      return word.length > 2 && !GENERIC.has(word) && !/^\d+$/.test(word);
    });

    const matches = VESPER.products
      .filter((product) => {
        if (category && product.category !== category) return false;
        if (max !== null && product.price > max) return false;
        if (!terms.length) return true;
        const haystack = [
          product.name, product.type, product.category,
          product.tagline, product.description, product.search_text,
        ].join(" ").toLowerCase();
        return terms.some((word) => haystack.includes(word));
      })
      .sort((a, b) => Number(b.featured) - Number(a.featured) || a.price - b.price);

    let reply;
    if (!matches.length) {
      reply = max !== null
        ? "Nothing under $" + max + " matches that. Try a different category or a looser word like 'leather' or 'lace'."
        : "Nothing in the catalog matches that exactly. Try men, women, accessories or shoes — or a material like leather or lace.";
    } else {
      const label = category
        ? "Here are " + category + " picks"
        : max !== null
          ? "Here are pieces under $" + max
          : "Here are some picks";
      reply = label + ":\n" + productLines(matches) + "\nTap a name to open the piece.";
    }

    if (context && context.product && /\b(this|it|current|here)\b/.test(query)) {
      reply = "You're looking at " + context.product + ". " + reply;
    }
    return withQuestion(reply, query, context);
  }

  /* -------------------------------- network ------------------------------- */

  function currentContext() {
    const params = new URLSearchParams(window.location.search);
    const context = {
      page: window.location.pathname.split("/").pop() || "index.html",
    };
    const category = params.get("category");
    if (category) context.category = category;
    const id = params.get("id");
    if (id) {
      const product = VESPER.getProduct(id);
      context.product = product
        ? product.name + " (" + product.category + ", " + VESPER.money(product.price) + ")"
        : id;
    }
    return context;
  }

  // Try the current site first, then localhost:8000. This lets a page opened
  // from disk (file://) or from another dev server reach the local API.
  async function apiFetch(path, options) {
    const bases = apiBase !== null ? [apiBase] : API_BASES;
    let lastError = null;
    for (const base of bases) {
      const url = base ? base + "/" + path.replace(/^\//, "") : path;
      try {
        const response = await fetch(url, options);
        const payload = await response.json().catch(function () { return {}; });
        if (response.ok) {
          apiBase = base;
          return payload;
        }
        lastError = new Error(payload.error || "Request failed: " + response.status);
        // A real API answered with a problem (rate limit, provider error, etc.).
        if (response.status !== 404) break;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("Assistant API unavailable");
  }

  function clientSystemPrompt(context) {
    const picks = VESPER.products.slice().sort(function (a, b) {
      return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    });
    const examples = picks.map(function (product) {
      return "- " + product.name + " | " + product.category + " | " + product.type +
        " | $" + product.price.toFixed(2) + " | product.html?id=" + product.id;
    }).join("\n");
    const lines = [
      "You are the VESPER store assistant. VESPER sells dark alternative clothing.",
      "Categories: men, women, accessories (hardware), shoes.",
      "BEHAVIOR: always suggest 1-3 real products from the catalog with prices and Markdown links. For gifts, infer the recipient and suggest first, then ask about style, budget and size. Also handle sizing, styling, materials and price comparisons. End EVERY reply with one short, relevant question such as 'How can I help you?', 'Do you want me to help you choose?' or \"Give me your size and I'll see if there's one that matches you.\" Keep replies to 2-5 short sentences.",
      "GROUNDING: copy product names, prices, sizes and IDs exactly from the catalog below. Never invent a product, brand, price, size, material or stock claim. If the shopper asks for something not in this catalog, say VESPER does not carry it — never claim an outside or made-up product exists.",
      "Full catalog (only these products exist):\n" + examples,
    ];
    if (context) {
      const parts = [context.page, context.category, context.product].filter(Boolean);
      if (parts.length) lines.push("Current page: " + parts.join("; "));
    }
    return lines.join("\n");
  }

  async function askDirectAI(messages) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 20000);
    try {
      const response = await fetch(DIRECT_AI.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: DIRECT_AI.model,
          messages: [{ role: "system", content: clientSystemPrompt(currentContext()) }].concat(messages),
          max_tokens: 600,
        }),
        signal: controller.signal,
      });
      const payload = await response.json().catch(function () { return {}; });
      if (!response.ok) {
        const detail = payload.error && (payload.error.message || payload.error);
        throw new Error(detail || "Direct AI failed: " + response.status);
      }
      const choices = payload.choices || [];
      const content = choices[0] && choices[0].message && choices[0].message.content;
      if (!content || !String(content).trim()) throw new Error("Empty AI reply");
      return String(content).trim();
    } finally {
      clearTimeout(timer);
    }
  }

  // Last line of defence: rewrite links to the real catalog name and reject
  // any reply that points at a product ID that does not actually exist.
  function sanitizeReply(text) {
    const value = String(text || "");
    const byId = {};
    VESPER.products.forEach(function (product) { byId[product.id] = product; });

    const ids = [];
    value.replace(/product\.html\?id=([A-Za-z0-9_-]+)/g, function (match, id) {
      ids.push(id);
      return match;
    });
    if (ids.some(function (id) { return !byId[id]; })) {
      throw new Error("AI mentioned a product outside the catalog");
    }

    return value
      .replace(/\[([^\]]+)\]\(product\.html\?id=([A-Za-z0-9_-]+)\)/g, function (match, label, id) {
        const product = byId[id];
        return product ? "[" + product.name + "](product.html?id=" + id + ")" : match;
      })
      .replace(/(^|\s)product\.html\?id=([A-Za-z0-9_-]+)/g, function (match, space, id) {
        const product = byId[id];
        return product ? space + "[" + product.name + "](product.html?id=" + id + ")" : match;
      });
  }

  async function askAI(messages) {
    if (!useDirect) {
      try {
        const payload = await apiFetch("api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: messages, context: currentContext() }),
        });
        if (!payload.reply) throw new Error("Empty assistant reply");
        return sanitizeReply(payload.reply);
      } catch (error) {
        // Local API unreachable — use the online model directly from the browser.
        useDirect = true;
        setMode("direct");
      }
    }
    return sanitizeReply(await askDirectAI(messages));
  }

  async function tryProbe() {
    try {
      const payload = await apiFetch("api/stats", { cache: "no-store" });
      if (payload.ai && payload.ai.configured) {
        useDirect = false;
        setMode("ai");
        return true;
      }
    } catch (error) {
      /* Server may still be starting. */
    }
    return false;
  }

  async function probeMode() {
    if (probing) return;
    probing = true;
    try {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        if (await tryProbe()) return;
        if (attempt < 3) {
          await new Promise(function (resolve) { setTimeout(resolve, 1200); });
        }
      }
      // No local API: go straight to the online model, no click or reload needed.
      useDirect = true;
      setMode("direct");
    } finally {
      probing = false;
    }
  }

  async function send(text) {
    const value = String(text || "").trim();
    if (!value || busy) return;

    addMessage("user", value);
    history.push({ role: "user", content: value });
    history = history.slice(-10);
    input.value = "";
    setBusy(true);

    let reply;
    let note = null;
    try {
      // Always try the live model first — even after a previous failure.
      reply = await askAI(history);
      setMode(useDirect ? "direct" : "ai");
    } catch (error) {
      setMode("offline");
      reply = localReply(value, currentContext());
      note = "AI unreachable right now — answered from the catalog. I'll retry on your next message.";
    }

    addMessage("assistant", reply, note);
    history.push({ role: "assistant", content: reply });
    history = history.slice(-10);
    setBusy(false);

    if (mode === "offline" && !suggestedOffline) {
      suggestedOffline = true;
      addMessage(
        "assistant",
        "Both the local API and the direct online model are unavailable — I'll keep retrying automatically. Want me to help you choose something from the catalog?"
      );
    }
  }

  /* ---------------------------------- UI ---------------------------------- */

  function widgetMarkup() {
    return `
      <button class="chat-fab" id="chat-fab" type="button" aria-label="Open VESPER assistant" aria-expanded="false" aria-controls="chat-panel">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5Z"></path><path d="M8 9h8M8 12h5"></path></svg>
        <span class="chat-fab__dot"></span>
      </button>
      <section class="chat-panel" id="chat-panel" role="dialog" aria-label="VESPER assistant" hidden>
        <header class="chat-panel__head">
          <div>
            <span class="eyebrow">Ask the dark side</span>
            <strong>VESPER assistant</strong>
          </div>
          <div class="chat-panel__actions">
            <button class="chat-icon-btn" id="chat-reset" type="button" title="Start a new chat" aria-label="Start a new chat">&#8635;</button>
            <button class="chat-icon-btn" id="chat-close" type="button" title="Close chat" aria-label="Close chat">&times;</button>
          </div>
        </header>
        <div class="chat-status" id="chat-status">Connecting…</div>
        <div class="chat-log" id="chat-log" aria-live="polite"></div>
        <div class="chat-suggestions">${SUGGESTIONS.map(function (item) {
          return '<button type="button" class="chat-suggestion">' + escapeHTML(item) + "</button>";
        }).join("")}</div>
        <form class="chat-form" id="chat-form">
          <input id="chat-input" type="text" placeholder="Ask about pieces, sizes, prices…" aria-label="Message the assistant" autocomplete="off" maxlength="500" />
          <button class="chat-send" id="chat-send" type="submit" aria-label="Send message">&#8593;</button>
        </form>
      </section>`;
  }

  function togglePanel(open) {
    const willOpen = open === undefined ? panel.hidden : open;
    panel.hidden = !willOpen;
    fab.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) input.focus();
  }

  function bind() {
    fab.addEventListener("click", function () { togglePanel(); });
    document.getElementById("chat-close").addEventListener("click", function () {
      togglePanel(false);
      fab.focus();
    });

    document.getElementById("chat-reset").addEventListener("click", function () {
      history = [];
      log.innerHTML = "";
      addMessage("assistant", "Fresh start. What are you looking for?");
      input.focus();
    });

    document.getElementById("chat-form").addEventListener("submit", function (event) {
      event.preventDefault();
      send(input.value);
    });

    VESPER.$$(".chat-suggestion").forEach(function (button) {
      button.addEventListener("click", function () { send(button.textContent); });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !panel.hidden) togglePanel(false);
    });
  }

  function init() {
    document.body.insertAdjacentHTML("beforeend", widgetMarkup());
    panel = document.getElementById("chat-panel");
    log = document.getElementById("chat-log");
    input = document.getElementById("chat-input");
    statusEl = document.getElementById("chat-status");
    fab = document.getElementById("chat-fab");
    sendButton = document.getElementById("chat-send");

    bind();
    addMessage(
      "assistant",
      "Hey. I'm the VESPER assistant — need something for after dark? Ask me about men, women, accessories, shoes, gifts or a price range. How can I help you?"
    );

    VESPER.catalogReady.then(probeMode).catch(function () { setMode("offline"); });

    // If the server starts later (or restarts), switch to live AI automatically.
    setInterval(function () {
      if (mode === "offline") probeMode();
    }, 10000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
