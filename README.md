# VESPER — alternative clothing storefront with SQLite catalog

A dark, responsive storefront for VESPER. The catalog now lives in a real **SQLite database** (`database/vesper.db`) with 120 items:

| Category | Items |
| --- | --- |
| Men | 50 |
| Women | 50 |
| Accessories / Hardware | 10 |
| Shoes | 10 |

The site is still a frontend demo: cart and account state are stored in the browser's `localStorage`, and checkout is a placeholder. Product data comes from the database through a small Python API.

## Run it

**Nothing to do after login:** `VESPER Auto Start.vbs` is installed in your Windows Startup folder. It starts `python server.py` hidden in the background at every logon and opens `http://localhost:8000/index.html` automatically. The chat widget also retries the connection, so it switches to live AI as soon as the server is ready. To disable this, delete `VESPER Auto Start.vbs` from your Startup folder.

`START_CHAT.bat` is still there for manual use (for example, if you closed the server).

Manual equivalent:

```bash
python server.py
```

Then open `http://localhost:8000`.

`server.py` builds/seeds the database automatically if it is missing, then serves both the static site and the API. No third-party packages are required.

Opening `index.html` directly still works: the site uses the generated snapshot in `js/catalog-fallback.js`, and the chat widget automatically looks for the API at `http://localhost:8000` (CORS is enabled) as soon as the server is running. For full database-backed search, use the server.

## API endpoints

| Endpoint | What it returns |
| --- | --- |
| `GET /api/products` | All 120 products, categories and counts |
| `GET /api/products?category=shoes` | Products filtered by category |
| `GET /api/search?q=boots` | Full-text-style search across names, types, taglines and descriptions |
| `GET /api/search?q=lace&category=women` | Search within a category |
| `GET /api/product/<id>` | One product (used by item detail pages) |
| `GET /api/categories` | Category list |
| `GET /api/stats` | Database path and item counts |

## How search and product pages work

- The search overlay calls `/api/search?q=...` while you type and shows matching articles from the database.
- Clicking any product opens `product.html?id=...`, which fetches `/api/product/<id>` and displays its picture, price, description, details, materials, care, sizes, colors and shipping info.
- If the API is unavailable, both features use the bundled snapshot so the demo keeps working offline.
- Every product card carries a clickable category tag (Men, Women, Accessories, Shoes). Clicking a tag — or a filter chip — shows only that category; the same filter can be opened directly with `index.html?category=women`. Cart lines link back to their category too.

## Files

| File | Purpose |
| --- | --- |
| `server.py` | Static server + JSON API |
| `database/vesper.db` | SQLite database |
| `database/catalog.py` | Database schema, seed data and snapshot generator |
| `database/products.json` | Human-readable snapshot of the database |
| `js/catalog-fallback.js` | Browser-ready snapshot for offline use |
| `js/data.js` | API client and catalog helpers |
| `css/styles.css` | Dark gothic styling |
| `assets/img/` | Locally stored product/editorial photography |

## AI assistant (chatbot)

A floating assistant is available on every page. By default it uses a **free online model with no API key or signup**, so it works as soon as you run `python server.py`. If that service is unavailable — or you open `index.html` directly from disk — it falls back to a built-in catalog helper.

Pick a provider with environment variables before starting `python server.py`:

| Provider | `VESPER_AI_PROVIDER` | Default model | Key variables |
| --- | --- | --- | --- |
| Pollinations (default, free) | `pollinations` | `openai` | none (anonymous, rate-limited) |
| Groq | `groq` | `llama-3.3-70b-versatile` | `VESPER_AI_KEY` or `GROQ_API_KEY` |
| Mistral | `mistral` | `mistral-small-latest` | `VESPER_AI_KEY` or `MISTRAL_API_KEY` |
| Hugging Face router | `huggingface` | `Qwen/Qwen2.5-72B-Instruct` | `VESPER_AI_KEY`, `HF_TOKEN` or `HUGGINGFACEHUB_API_TOKEN` |
| Local Ollama | `ollama` | `llama3.2` | none (needs Ollama running locally) |

No setup needed for the default:

```bash
python server.py
```

To use a keyed provider instead:

```bash
$env:VESPER_AI_PROVIDER = "groq"
$env:VESPER_AI_KEY = "your-api-key"
python server.py
```

`VESPER_AI_MODEL` overrides the model and `VESPER_AI_BASE_URL` overrides the endpoint for any other OpenAI-compatible API. The key is only read by `server.py` — the browser calls `POST /api/chat`, and the proxy adds catalog context so recommendations can link to real products. Keyed providers allow 15 requests per minute per client; the free Pollinations tier is limited to roughly one request every 45 seconds and 100 replies per day per IP, so the server enforces that limit automatically.

Important: chat messages are sent to the selected provider to generate a reply. The widget probes the current site first, then `http://localhost:8000`, and keeps retrying. If the local API can't be reached (blocked by browser security, server closed, etc.), it calls the same online model **directly from the browser** using the bundled catalog — so you still get live answers with no setup. Only if both paths fail does it temporarily show "Catalog helper · offline mode"; it retries on your next message.

### Assistant behavior

The assistant is set up to handle more than category/price search — gifts ("I want to buy a gift for my sister"), outfit ideas, sizing and fit, materials/care and product comparisons. It suggests 1–3 real catalog pieces with prices and links first, then asks a relevant follow-up question to narrow things down ("How can I help you?", "Do you want me to help you choose?", "Give me your size and I'll see if there's one that matches you.").

This is done in two places so it works with or without an API key:

- `server.py` → `ai_system_prompt()` teaches the live model the behavior with rules and few-shot examples built from real catalog products.
- `js/chat.js` → `localReply()` applies the same gift, sizing, styling and follow-up-question rules in the offline catalog helper.

### Grounding — no invented products

The assistant is restricted to the 120 real products in `database/vesper.db`. Both the server prompt and the browser-direct prompt include the **full catalog** (name, category, type, price and ID), and instruct the model to say "VESPER does not carry it" rather than claim an outside or made-up product exists.

Two validation layers enforce this:

- `server.py` → `ground_reply()` rejects any reply with an unknown product ID, rewrites link labels to the exact catalog name, and replaces a hallucinated answer with `safe_catalog_reply()` built only from database rows.
- `js/chat.js` → `sanitizeReply()` does the same check on replies from either the local API or the direct browser call; an invalid reply falls back to the catalog helper.

VESPER is a demo storefront with a fixed catalog — it is not connected to live inventory from other retailers.

## Rebuild the database

```bash
python database/catalog.py
```

This regenerates `database/vesper.db`, `database/products.json` and `js/catalog-fallback.js`.

## Demo notes

- Passwords are stored in plain text in `localStorage` for demo purposes only — replace with real authentication before production use.
- Product photography is sourced from Pexels and stored locally so the site works without a network connection.
