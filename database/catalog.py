"""Build and seed the VESPER SQLite catalog.

Run `python database/catalog.py` to rebuild the database, the JSON snapshot,
and the browser fallback file. `server.py` calls ensure_database() on startup.
"""

import json
import os
import re
import sqlite3
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(ROOT, "database", "vesper.db")
JSON_PATH = os.path.join(ROOT, "database", "products.json")
FALLBACK_PATH = os.path.join(ROOT, "js", "catalog-fallback.js")

COLLECTION = "Nocturne"
SHIPPING = "Free shipping over $100. 30-day returns on unworn items."

CATEGORIES = [
    {
        "id": "men",
        "name": "Men",
        "blurb": "Leather, denim and bad intentions.",
        "image": "assets/img/category-men.jpg",
    },
    {
        "id": "women",
        "name": "Women",
        "blurb": "Lace, chains and quiet menace.",
        "image": "assets/img/category-women.jpg",
    },
    {
        "id": "accessories",
        "name": "Hardware",
        "blurb": "The sharp edges that finish it.",
        "image": "assets/img/category-hardware.jpg",
    },
    {
        "id": "shoes",
        "name": "Shoes",
        "blurb": "Built to outlast the mosh pit.",
        "image": "assets/img/combat-boots.jpg",
    },
]

MEN_ENTRIES = [
    "Ruin Band Tee|Band Tees",
    "Blackout Biker Jacket|Outerwear",
    "Ashes Ripped Denim|Denim",
    "Static Denim Vest|Outerwear",
    "Void Pullover Hoodie|Hoodies",
    "Necrosis Graphic Tee|Band Tees",
    "Ironcross Work Shirt|Shirts",
    "Casement Longline Coat|Outerwear",
    "Grave Digger Flannel|Shirts",
    "Hexmesh Knit Sweater|Knitwear",
    "Dagger Zip Hoodie|Hoodies",
    "Cinder Utility Jacket|Outerwear",
    "Damnation Band Tee|Band Tees",
    "Sawblade Leather Vest|Outerwear",
    "Nocturne Oxford Shirt|Shirts",
    "Bloodmoon Crewneck|Knitwear",
    "Rattlesnake Denim Jacket|Denim",
    "Concrete Gore Parka|Outerwear",
    "Static Bleach Tee|Band Tees",
    "Widowmaker Bomber|Outerwear",
    "Coldiron Cardigan|Knitwear",
    "Black Mass Trousers|Trousers",
    "Requiem Slim Shirt|Shirts",
    "Thornfield Henley|Shirts",
    "Antichrist Anorak|Outerwear",
    "Gravelight Sweatshirt|Knitwear",
    "Skeleton Key Tee|Band Tees",
    "Nightshift Cargo Pants|Trousers",
    "Crucifix Knit Vest|Knitwear",
    "Blackout Trench Coat|Outerwear",
    "Feral Flannel Shirt|Shirts",
    "Doomsday Denim Trucker|Denim",
    "Wraith Quarter Zip|Knitwear",
    "Iron Saint Tee|Band Tees",
    "Dust to Dust Hoodie|Hoodies",
    "Hexed Workwear Jacket|Outerwear",
    "Deadair Graphic Tee|Band Tees",
    "Ironvein Mechanic Shirt|Shirts",
    "Halloway Knit Sweater|Knitwear",
    "Ravenous Band Tee|Band Tees",
    "Vandalized Chinos|Trousers",
    "Sepia Sermon Shirt|Shirts",
    "Blackthorn Zip Jacket|Outerwear",
    "Ashen Night Tee|Band Tees",
    "Warpath Cargo Vest|Outerwear",
    "Cryptkeeper Cardigan|Knitwear",
    "Lowlight Long Sleeve|Shirts",
    "Terminal Velocity Tee|Band Tees",
    "Obsidian Overcoat|Outerwear",
    "Feral Nocturne Hoodie|Hoodies",
]

WOMEN_ENTRIES = [
    "Nightshade Corset Top|Tops",
    "Widow Lace Dress|Dresses",
    "Graveyard Pleated Skirt|Skirts",
    "Coffin Cut Blouse|Tops",
    "Bloodmoon Bodysuit|Bodysuits",
    "Raven Feather Cardigan|Knitwear",
    "Velvet Hex Dress|Dresses",
    "Thornlace Camisole|Tops",
    "Black Veil Maxi Dress|Dresses",
    "Static Fishnet Top|Tops",
    "Morningstar Mini Skirt|Skirts",
    "Ashes Ripped Leggings|Leggings",
    "Nocturne Off-Shoulder Top|Tops",
    "Cinder Mesh Bodysuit|Bodysuits",
    "Death Bloom Wrap Dress|Dresses",
    "Silverthorn Lace Blouse|Tops",
    "Ironrose Bustier|Tops",
    "Vesper Slip Dress|Dresses",
    "Hexwing Cropped Jacket|Outerwear",
    "Midnight Lace Skirt|Skirts",
    "Ghostlight Knit Top|Tops",
    "Obsidian Wide-Leg Trousers|Trousers",
    "Sinister Satin Blouse|Tops",
    "Funeral Veil Cape Dress|Dresses",
    "Needle & Thread Corset|Tops",
    "Darkwater Jumpsuit|Jumpsuits",
    "Thorned Velvet Top|Tops",
    "Black Mass Pinafore Dress|Dresses",
    "Nightfall Fishnet Dress|Dresses",
    "Crimson Hourglass Corset|Tops",
    "Wraithlayer Cardigan|Knitwear",
    "Ruin Ruffle Skirt|Skirts",
    "Cemetery Lace Blouse|Tops",
    "Static Slip Top|Tops",
    "Ravenhold Leather Jacket|Outerwear",
    "Moonless Maxi Skirt|Skirts",
    "Hallowed Bodycon Dress|Dresses",
    "Duskfall Knit Dress|Dresses",
    "Velvet Thorn Bodysuit|Bodysuits",
    "Widow's Web Top|Tops",
    "Blackbird Blouse|Tops",
    "Hexbloom Skater Dress|Dresses",
    "Sable Satin Skirt|Skirts",
    "Necrotic Lace Dress|Dresses",
    "Lowlight Lace-Up Top|Tops",
    "Ghost Town Hoodie|Hoodies",
    "Nightshade Wide Trousers|Trousers",
    "Bloodline Lace Corset|Tops",
    "Afterglow Mesh Dress|Dresses",
    "Eternal Night Coat|Outerwear",
]

ACCESSORY_ENTRIES = [
    "Silverthorn Chain Necklace|Jewelry",
    "Cinder Studded Belt|Belts",
    "Signal Black Sunglasses|Eyewear",
    "Frostbite Ribbed Beanie|Headwear",
    "Choker of Thorns|Jewelry",
    "Hex Signet Rings|Jewelry",
    "Coffin Crossbody Bag|Bags",
    "Graveglove Leather Gloves|Gloves",
    "Nightfall Silk Scarf|Scarves",
    "Raven Wool Cap|Headwear",
]

SHOE_ENTRIES = [
    "Hex Combat Boots|Boots",
    "Chasm Platform Boots|Platforms",
    "Gravewalker Leather Boots|Boots",
    "Nocturne Lace-Up Sneakers|Sneakers",
    "Widow Wedge Heels|Heels",
    "Blackout Chelsea Boots|Boots",
    "Irontoe Steel-Toe Boots|Boots",
    "Shadowstep Platform Sandals|Sandals",
    "Ravenrow Loafers|Loafers",
    "Bloodmoon Ankle Boots|Boots",
]

ENTRY_SETS = {
    "men": (MEN_ENTRIES, "m", (34, 210)),
    "women": (WOMEN_ENTRIES, "w", (38, 198)),
    "accessories": (ACCESSORY_ENTRIES, "a", (28, 98)),
    "shoes": (SHOE_ENTRIES, "s", (88, 188)),
}

TAGLINES = {
    "men": [
        "Built for the after-hours.",
        "Loud without saying a word.",
        "Heavy enough to mean it.",
        "Made to be scuffed, not babied.",
    ],
    "women": [
        "Soft, sharp, unforgiving.",
        "Structure with a soft spot.",
        "Made for the walk home after.",
        "A little schoolyard menace.",
    ],
    "accessories": [
        "The sharp edges that finish it.",
        "A little hardware goes a long way.",
        "Weight around your neck.",
        "Small details, big menace.",
    ],
    "shoes": [
        "Made to outlast the mosh pit.",
        "Grounded in the dark.",
        "Every step hits harder.",
        "Scuffed, kept, never replaced.",
    ],
}

COLORS = {
    "men": [
        {"name": "Black", "hex": "#111111"},
        {"name": "Charcoal", "hex": "#3a3a3e"},
        {"name": "Oxblood", "hex": "#5c1f27"},
    ],
    "women": [
        {"name": "Black", "hex": "#111111"},
        {"name": "Oxblood", "hex": "#5c1f27"},
        {"name": "Bone", "hex": "#d8cfc0"},
    ],
    "accessories": [
        {"name": "Oxidized Silver", "hex": "#8e8e93"},
        {"name": "Black", "hex": "#111111"},
        {"name": "Gunmetal", "hex": "#3a3a3e"},
    ],
    "shoes": [
        {"name": "Black", "hex": "#111111"},
        {"name": "Oxblood", "hex": "#5c1f27"},
    ],
}

IMAGE_SETS = {
    "men_tees": ["band-tee.jpg", "band-tee-2.jpg", "band-tee-3.jpg"],
    "men_outer": ["biker-jacket.jpg", "biker-jacket-2.jpg", "biker-jacket-3.jpg"],
    "men_denim": ["ripped-denim.jpg", "ripped-denim-2.jpg", "ripped-denim-3.jpg"],
    "men_vest": ["denim-vest.jpg", "denim-vest-2.jpg", "denim-vest-3.jpg"],
    "women_corset": ["corset-top.jpg", "corset-top-2.jpg", "corset-top-3.jpg"],
    "women_dress": ["lace-dress.jpg", "lace-dress-2.jpg", "lace-dress-3.jpg"],
    "women_skirt": ["pleated-skirt.jpg", "pleated-skirt-2.jpg", "pleated-skirt-3.jpg"],
    "accessory_chain": ["chain-necklace.jpg", "chain-necklace-2.jpg", "chain-necklace-3.jpg"],
    "accessory_belt": ["studded-belt.jpg", "studded-belt-2.jpg", "studded-belt-3.jpg"],
    "accessory_shades": ["sunglasses.jpg", "sunglasses-2.jpg", "sunglasses-3.jpg"],
    "accessory_hat": ["beanie.jpg", "beanie-2.jpg", "beanie-3.jpg"],
    "shoes_boots": ["combat-boots.jpg", "combat-boots-2.jpg", "combat-boots-3.jpg"],
}

SCHEMA = """
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;

CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    blurb TEXT NOT NULL,
    image TEXT NOT NULL
);

CREATE TABLE products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    type TEXT NOT NULL,
    price REAL NOT NULL,
    compare_at REAL,
    badge TEXT NOT NULL,
    featured INTEGER NOT NULL,
    rating REAL NOT NULL,
    reviews INTEGER NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    details TEXT NOT NULL,
    materials TEXT NOT NULL,
    care TEXT NOT NULL,
    shipping TEXT NOT NULL,
    sizes TEXT NOT NULL,
    colors TEXT NOT NULL,
    images TEXT NOT NULL,
    search_text TEXT NOT NULL,
    FOREIGN KEY (category) REFERENCES categories(id)
);

CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_name ON products(name);
"""


def slugify(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def sizes_for(category, product_type):
    value = product_type.lower()
    if category == "shoes":
        return ["6", "7", "8", "9", "10", "11"]
    if category == "accessories":
        return ["One size"]
    if any(word in value for word in ("trouser", "pant", "chino", "denim", "legging")):
        return ["28", "30", "32", "34", "36", "38"]
    return ["XS", "S", "M", "L", "XL"]


def materials_for(category, product_type):
    value = product_type.lower()
    if category == "shoes":
        return (
            "Leather or suede upper with a lugged rubber outsole and textile lining.",
            "Wipe with a damp cloth. Condition occasionally. Air dry away from heat.",
        )
    if category == "accessories":
        return (
            "Oxidized metal, genuine leather or acetate, depending on the piece.",
            "Keep dry. Wipe with a soft cloth and store away from direct sunlight.",
        )
    if any(word in value for word in ("jacket", "coat", "parka", "anorak", "bomber", "trench", "vest")):
        return (
            "Heavyweight shell with a soft lining and reinforced seams.",
            "Specialist clean recommended. Spot clean where possible; do not tumble dry.",
        )
    if any(word in value for word in ("dress", "skirt", "blouse", "bodysuit", "camisole", "lace")):
        return (
            "Lace, satin or cotton blend with a soft lining where needed.",
            "Hand wash cold. Hang dry. Cool iron on the reverse if needed.",
        )
    return (
        "100% cotton, 220 gsm. Printed with water-based ink where applicable.",
        "Machine wash cold inside out. Hang dry. Do not iron the print.",
    )


def images_for(category, product_type, index):
    value = product_type.lower()
    if category == "men":
        if any(word in value for word in ("jacket", "coat", "parka", "anorak", "bomber", "trench")):
            key = "men_outer"
        elif "denim" in value or "trucker" in value:
            key = "men_denim"
        elif "vest" in value:
            key = "men_vest"
        else:
            key = "men_tees"
    elif category == "women":
        if "dress" in value or "jumpsuit" in value:
            key = "women_dress"
        elif "skirt" in value:
            key = "women_skirt"
        else:
            key = "women_corset"
    elif category == "accessories":
        if any(word in value for word in ("belt", "bag", "glove")):
            key = "accessory_belt"
        elif any(word in value for word in ("sunglass", "eyewear")):
            key = "accessory_shades"
        elif any(word in value for word in ("beanie", "cap", "scarf")):
            key = "accessory_hat"
        else:
            key = "accessory_chain"
    else:
        key = "shoes_boots"

    base = IMAGE_SETS[key]
    return ["assets/img/" + base[offset % len(base)] for offset in range(index % 3, index % 3 + 3)]


def build_product(category, name, product_type, number, prefix, price_range):
    slug = slugify(name)
    low, high = price_range
    price = float(low + ((number * 13) % (high - low + 1)))

    badge_cycle = number % 9
    if badge_cycle == 0:
        badge = "Sale"
        compare_at = round(price * 1.25, 2)
    elif badge_cycle == 3:
        badge = "New"
        compare_at = None
    elif badge_cycle == 6:
        badge = "Cult pick"
        compare_at = None
    else:
        badge = ""
        compare_at = None

    model_note = (
        "Unisex styling."
        if category in ("accessories", "shoes")
        else "Model is 5'8\" and wears a size S."
        if category == "women"
        else "Model is 6'0\" and wears a size M."
    )

    details = [
        "Part of the limited " + COLLECTION + " drop.",
        "Heavyweight construction with reinforced seams.",
        "Antique hardware and contrast stitching throughout.",
        model_note,
    ]

    materials, care = materials_for(category, product_type)
    description = (
        "The "
        + name
        + " takes the sharpest details of the "
        + COLLECTION
        + " drop and makes them wearable every night. Cut with a deliberate silhouette and finished with hardware that holds up, it is the kind of piece you keep reaching for."
    )

    sizes = sizes_for(category, product_type)
    colors = COLORS[category]
    images = images_for(category, product_type, number)
    tagline = TAGLINES[category][number % len(TAGLINES[category])]

    product = {
        "id": prefix + "-" + format(number, "02d") + "-" + slug,
        "name": name,
        "category": category,
        "type": product_type,
        "price": price,
        "compare_at": compare_at,
        "badge": badge,
        "featured": number % 7 == 1,
        "rating": round(4.2 + ((number * 7) % 9) / 10, 1),
        "reviews": 18 + (number * 29) % 310,
        "tagline": tagline,
        "description": description,
        "details": details,
        "materials": materials,
        "care": care,
        "shipping": SHIPPING,
        "sizes": sizes,
        "colors": colors,
        "images": images,
    }
    product["search_text"] = " ".join(
        [
            product["name"],
            product["type"],
            category,
            product["tagline"],
            product["description"],
        ]
    ).lower()
    return product


def generate_products():
    products = []
    for category, (entries, prefix, price_range) in ENTRY_SETS.items():
        for offset, entry in enumerate(entries, start=1):
            name, product_type = entry.split("|", 1)
            products.append(build_product(category, name, product_type, offset, prefix, price_range))
    return products


def encode_product(product):
    row = dict(product)
    for key in ("details", "sizes", "colors", "images"):
        row[key] = json.dumps(row[key], ensure_ascii=False)
    row["featured"] = 1 if product["featured"] else 0
    return row


def decode_product(row):
    product = dict(row)
    for key in ("details", "sizes", "colors", "images"):
        value = product.get(key)
        if isinstance(value, str):
            try:
                product[key] = json.loads(value)
            except (TypeError, ValueError):
                product[key] = []
    product["featured"] = bool(product.get("featured"))
    product["price"] = float(product.get("price", 0))
    if product.get("compare_at") is not None:
        product["compare_at"] = float(product["compare_at"])
    product["rating"] = float(product.get("rating", 0))
    product["reviews"] = int(product.get("reviews", 0))
    return product


def count_by_category(products):
    counts = {}
    for product in products:
        counts[product["category"]] = counts.get(product["category"], 0) + 1
    return counts


def write_snapshot(products):
    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "sqlite",
        "categories": CATEGORIES,
        "products": products,
        "counts": count_by_category(products),
    }
    with open(JSON_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)

    compiled = (
        "/* Generated from database/vesper.db by database/catalog.py. "
        "Used when the site is opened without the API server. */\n"
        "window.VESPER_FALLBACK_CATALOG = "
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )
    with open(FALLBACK_PATH, "w", encoding="utf-8") as handle:
        handle.write(compiled)


def ensure_database(force=False):
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    products = generate_products()

    if force or not os.path.exists(DB_PATH):
        connection = sqlite3.connect(DB_PATH)
        try:
            cursor = connection.cursor()
            cursor.executescript(SCHEMA)
            cursor.executemany(
                "INSERT INTO categories (id, name, blurb, image) VALUES (:id, :name, :blurb, :image)",
                CATEGORIES,
            )
            columns = [
                "id",
                "name",
                "category",
                "type",
                "price",
                "compare_at",
                "badge",
                "featured",
                "rating",
                "reviews",
                "tagline",
                "description",
                "details",
                "materials",
                "care",
                "shipping",
                "sizes",
                "colors",
                "images",
                "search_text",
            ]
            placeholders = ", ".join(":" + column for column in columns)
            cursor.executemany(
                "INSERT INTO products (" + ", ".join(columns) + ") VALUES (" + placeholders + ")",
                [encode_product(product) for product in products],
            )
            connection.commit()
        finally:
            connection.close()

    write_snapshot(products)
    return products


if __name__ == "__main__":
    seeded = ensure_database(force=True)
    print("Built " + DB_PATH)
    print("Products: " + str(len(seeded)))
    print("Counts: " + str(count_by_category(seeded)))
