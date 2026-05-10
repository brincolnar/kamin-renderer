import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const CATEGORY_URL = "https://peci-keramika.si/kategorija-izdelka/kaminski-vlozki";
const ROOT_DIR = path.resolve(import.meta.dirname, "..");
const CATALOG_PATH = path.join(ROOT_DIR, "src", "data", "fireplaceInserts.json");
const IMAGE_DIR = path.join(ROOT_DIR, "public", "catalog-images");

const decodeHtml = (value = "") =>
  value
    .replaceAll("&#8221;", '"')
    .replaceAll("&#8243;", '"')
    .replaceAll("&#039;", "'")
    .replaceAll("&#8211;", "-")
    .replaceAll("&#8212;", "-")
    .replaceAll("&ndash;", "-")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .replaceAll("&#215;", "x")
    .replaceAll("&nbsp;", " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

const slugify = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const fetchText = async (url) => {
  const response = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0 Peci Keramika configurator catalog seed",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }

  return response.text();
};

const absoluteUrl = (url) => {
  if (!url) {
    return "";
  }

  return new URL(url, CATEGORY_URL).toString();
};

const parseProductsFromCategory = (html) => {
  const products = [];
  const productMatches = html.matchAll(/<li class="product[\s\S]*?<\/li>/g);

  for (const match of productMatches) {
    const block = match[0];
    const href = block.match(/<a href="([^"]+)" class="woocommerce-LoopProduct-link/)?.[1];
    const name = decodeHtml(block.match(/woocommerce-loop-product__title">([\s\S]*?)<\/h2>/)?.[1]);
    const glazingType = decodeHtml(block.match(/<p class='product-oblik'>([\s\S]*?)<\/p>/)?.[1]);
    const thumbnail =
      block.match(/data-src="([^"]+)"/)?.[1] ||
      block.match(/src="([^"]*wp-content\/uploads[^"]+)"/)?.[1] ||
      "";

    if (!href || !name) {
      continue;
    }

    products.push({
      detailUrl: absoluteUrl(href),
      glazingType: glazingType || "Za svetovanje",
      name,
      thumbnailUrl: absoluteUrl(thumbnail),
    });
  }

  return products;
};

const parseAttributes = (html) => {
  const attributes = {};
  const rowMatches = html.matchAll(
    /woocommerce-product-attributes-item[\s\S]*?<th[^>]*>([\s\S]*?)<\/th>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>/g,
  );

  for (const row of rowMatches) {
    const label = decodeHtml(row[1]);
    const value = decodeHtml(row[2]);
    if (label && value) {
      attributes[label] = value;
    }
  }

  return attributes;
};

const parseMeta = (html, property) => {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return decodeHtml(html.match(new RegExp(`<meta property="${escaped}" content="([^"]*)"`, "i"))?.[1]);
};

const parseProductDetail = async (product) => {
  const html = await fetchText(product.detailUrl);
  const attributes = parseAttributes(html);
  const imageUrl = parseMeta(html, "og:image") || product.thumbnailUrl;
  const description = parseMeta(html, "og:description");
  const title = parseMeta(html, "og:title").replace(" - Peči Keramika", "") || product.name;

  return {
    ...product,
    attributes,
    description,
    imageUrl: absoluteUrl(imageUrl),
    name: title,
  };
};

const parsePowerKw = (value = "") => {
  const match = value.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*kW/i);
  return match ? Number(match[1]) : null;
};

const priceRangeFor = (product) => {
  const power = parsePowerKw(product.attributes["Moč"]) ?? 8;
  const glazingPremium = {
    "Ravna zasteklitev": 0,
    "Kotna zasteklitev": 900,
    "Tristranska zasteklitev": 1400,
    "Tunelska zasteklitev": 1700,
  }[product.attributes["Vrsta zasteklitve"] || product.glazingType] ?? 800;
  const base = 2900 + glazingPremium + Math.max(0, power - 6) * 260;
  const min = Math.round(base / 100) * 100;
  const max = min + 1800;

  return {
    currency: "EUR",
    disclaimer: "Okvirna, neobvezujoca ocena za prototip. Ni uradna ponudba.",
    max,
    min,
  };
};

const extensionFromUrl = (url) => {
  const pathname = new URL(url).pathname;
  const extension = path.extname(pathname).toLowerCase();
  return extension && extension.length <= 6 ? extension : ".jpg";
};

const downloadImage = async (url, slug) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }

  const extension = extensionFromUrl(url);
  const filename = `${slug}${extension}`;
  const outputPath = path.join(IMAGE_DIR, filename);
  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(outputPath, buffer);

  return `/catalog-images/${filename}`;
};

const categoryUrls = [CATEGORY_URL, `${CATEGORY_URL}/page/2`, `${CATEGORY_URL}/page/3`, `${CATEGORY_URL}/page/4`];

await mkdir(path.dirname(CATALOG_PATH), { recursive: true });
await mkdir(IMAGE_DIR, { recursive: true });

const categoryProducts = [];
for (const url of categoryUrls) {
  const html = await fetchText(url);
  categoryProducts.push(...parseProductsFromCategory(html));
}

const byUrl = new Map();
for (const product of categoryProducts) {
  byUrl.set(product.detailUrl, product);
}

const detailedProducts = [];
let index = 0;
for (const product of byUrl.values()) {
  index += 1;
  console.log(`(${index}/${byUrl.size}) ${product.name}`);
  const detail = await parseProductDetail(product);
  const id = slugify(detail.name);
  let imagePath = "";

  try {
    imagePath = await downloadImage(detail.imageUrl, id);
  } catch (error) {
    console.warn(error.message);
  }

  detailedProducts.push({
    id,
    name: detail.name,
    sourceUrl: detail.detailUrl,
    imagePath,
    sourceImageUrl: detail.imageUrl,
    description: detail.description,
    glazingType: detail.attributes["Vrsta zasteklitve"] || detail.glazingType,
    manufacturer: "Kobok",
    powerKw: parsePowerKw(detail.attributes["Moč"]),
    openingSize: detail.attributes["Dim. kaminskega stekla (Š x V)"] || null,
    doorHeights: detail.attributes["Višine vratc (cm)"] || null,
    fuel: detail.attributes["Kurivo"] || null,
    airIntake: detail.attributes["Dovod zraka"] || null,
    chimney: detail.attributes["Velikost dimnika"] || null,
    energyClass: detail.attributes["Energijski razred"] || null,
    minDepth: detail.attributes["Min. globina za vgradnjo"] || null,
    accessories: detail.attributes["Dodatki"]
      ? detail.attributes["Dodatki"].split(",").map((item) => item.trim()).filter(Boolean)
      : [],
    attributes: detail.attributes,
    priceRange: priceRangeFor(detail),
  });
}

detailedProducts.sort((left, right) => left.name.localeCompare(right.name, "sl"));

await writeFile(
  CATALOG_PATH,
  `${JSON.stringify(
    {
      source: CATEGORY_URL,
      seededAt: new Date().toISOString(),
      notes: [
        "Seeded from the public Peči Keramika fireplace insert catalog.",
        "Price ranges are placeholder prototype data and are not official offers.",
      ],
      products: detailedProducts,
    },
    null,
    2,
  )}\n`,
);

console.log(`Wrote ${detailedProducts.length} products to ${CATALOG_PATH}`);
