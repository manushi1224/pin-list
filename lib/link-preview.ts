import dns from "node:dns/promises";
import net from "node:net";

/**
 * Structured product metadata returned by /api/link-preview.
 * Any field that could not be found is returned as null.
 */
export interface LinkPreviewData {
  title: string | null;
  description: string | null;
  image: string | null;
  price: number | null;
  currency: string | null;
}

export interface LinkPreviewResult {
  ok: boolean;
  data?: LinkPreviewData;
  error?: string;
  /** HTTP status code suggestion for the API route */
  status: number;
}

export const FRIENDLY_FETCH_ERROR =
  "Couldn't read this link, please fill details manually.";

// Safety limits
const FETCH_TIMEOUT_MS = 10000; // 10-second total budget (handles redirect chains + slower stores)
const MICROLINK_TIMEOUT_MS = 15000; // 15-second budget for Microlink Pro fallback
const MICROLINK_ENDPOINT = "https://pro.microlink.io";
const MAX_RESPONSE_BYTES = 3 * 1024 * 1024; // Read up to 3 MB of HTML (stores like Flipkart place JSON-LD near ~1.8 MB)
const MAX_REDIRECTS = 6; // Short links (amzn.in, dl.flipkart.com, bit.ly) can hop 3-5 times
const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_IMAGE_URL_LENGTH = 2048;

// Upstream HTTP statuses that commonly indicate cloud-IP / WAF blocking
const BLOCKED_HTTP_STATUSES = new Set([403, 429, 503, 529]);

// Hostnames that should never be fetched from the server
const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
]);

// Titles commonly returned by anti-bot walls / captchas / empty interstitials instead of real product pages
const BOT_BLOCK_TITLE_PATTERNS = [
  /^just a moment\.{0,3}$/i,
  /^attention required/i,
  /^access denied/i,
  /^robot check/i,
  /^robot or human/i,
  /^are you a robot/i,
  /^are you human/i,
  /^verify you are human/i,
  /^human verification/i,
  /^security check/i,
  /^captcha/i,
  /^continue shopping$/i,
  /^sorry!\s*something went wrong/i,
  /^something went wrong/i,
  /^pardon our interruption/i,
  /^403 forbidden/i,
  /^forbidden$/i,
  /^429 too many requests/i,
  /^too many requests/i,
  /^503 service unavailable/i,
  /^service unavailable/i,
  /^temporarily unavailable/i,
  /^request blocked/i,
  /^blocked$/i,
  /^one more step/i,
  /^checking your browser/i,
  /^ddos-guard/i,
  /^please wait\.{0,3}$/i,
  /^bot or not/i,
  /^click to verify/i,
  /^error\s*\d{3}\b/i,
  /^page not found/i,
  /^amazon\.[a-z.]+$/i,
  /^flipkart\.com$/i,
];

// Image URL patterns belonging to CAPTCHA or anti-bot challenge pages
const BOT_BLOCK_IMAGE_PATTERNS = [
  /captcha-delivery\.com/i,
  /opfcaptcha/i,
  /px-captcha/i,
  /\/errors\/validatecaptcha/i,
  /\/cdn-cgi\/challenge-platform/i,
  /challenges\.cloudflare\.com/i,
  /hcaptcha\.com/i,
  /(?:google|gstatic)\.com\/recaptcha/i,
  /(?:^|\/)captcha(?:\/|[._-]|$)/i,
  /(?:^|\/)(?:access-denied|robot-check|bot-block|human-verification)(?:\/|[._-]|$)/i,
];

// Descriptions commonly served on CAPTCHA / anti-bot walls
const BOT_BLOCK_DESCRIPTION_PATTERNS = [
  /enter the characters you see below/i,
  /sorry,\s*we just need to make sure you(?:'|’)?re not a robot/i,
  /enable javascript and cookies to continue/i,
  /please verify you are a human/i,
  /checking if the site connection is secure/i,
  /access to this page has been denied/i,
  /pardon our interruption/i,
  /we(?:'|’)?ve detected unusual activity/i,
];

// Unmistakable HTML signatures of CAPTCHA / anti-bot interstitial pages
const BOT_CHALLENGE_HTML_PATTERNS = [
  /\/errors\/validateCaptcha/i,
  /opfcaptcha/i,
  /enter the characters you see below/i,
  /sorry,\s*we just need to make sure you(?:'|’)?re not a robot/i,
  /id\s*=\s*["']challenge-form["']/i,
  /id\s*=\s*["']cf-challenge-running["']/i,
  /checking if the site connection is secure/i,
  /enable javascript and cookies to continue/i,
  /geo\.captcha-delivery\.com/i,
  /id\s*=\s*["']px-captcha["']/i,
  /press\s*(?:&amp;|&)\s*hold to confirm you are a human/i,
];

/**
 * Checks whether an IPv4 address belongs to a private, loopback, link-local,
 * carrier-grade NAT, multicast, or otherwise reserved range.
 */
function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b, c] = parts;

  if (a === 0) return true; // 0.0.0.0/8 ("this network")
  if (a === 10) return true; // 10.0.0.0/8 (RFC 1918 private)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC 1918 private)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 (IETF protocol)
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC 1918 private)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved

  return false;
}

/**
 * Checks whether an IPv6 address is loopback, unspecified, link-local,
 * unique-local (private), multicast, or maps to a private IPv4 address.
 */
function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split("%")[0]; // Strip any zone index (e.g. %eth0)

  if (ip === "::" || ip === "::1") return true;

  // Handle IPv4-mapped IPv6 addresses in dotted form: ::ffff:127.0.0.1
  const dottedMapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (dottedMapped) {
    return isPrivateIpv4(dottedMapped[1]);
  }

  // Handle IPv4-mapped IPv6 addresses in hex form: ::ffff:7f00:1
  const hexMapped = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMapped) {
    const hi = parseInt(hexMapped[1], 16);
    const lo = parseInt(hexMapped[2], 16);
    const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isPrivateIpv4(ipv4);
  }

  // Expand compressed IPv6 to inspect the leading 16-bit group safely
  const firstGroupHex = ip.startsWith("::") ? "0" : ip.split(":")[0];
  const firstGroup = parseInt(firstGroupHex || "0", 16);
  if (Number.isNaN(firstGroup)) return true;

  // ::/96 legacy IPv4-compatible, loopback, or unspecified
  if (ip.startsWith("::") && !ip.startsWith("::ffff:")) return true;
  // fc00::/7 — Unique Local Addresses (private IPv6)
  if ((firstGroup & 0xfe00) === 0xfc00) return true;
  // fe80::/10 — Link-local
  if ((firstGroup & 0xffc0) === 0xfe80) return true;
  // fec0::/10 — Deprecated site-local
  if ((firstGroup & 0xffc0) === 0xfec0) return true;
  // ff00::/8 — Multicast
  if ((firstGroup & 0xff00) === 0xff00) return true;
  // 100::/64 — Discard-Only
  if (firstGroup === 0x0100) return true;
  // 64:ff9b::/96 — NAT64 well-known prefix
  if (ip.startsWith("64:ff9b:")) return true;

  return false;
}

/**
 * Returns true if the given IP (v4 or v6) must be blocked for SSRF safety.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true; // Unknown format -> fail closed
}

/**
 * Validates that a URL is safe to fetch from our server:
 * 1. Only http:// and https:// schemes are allowed.
 * 2. No embedded credentials (user:pass@host).
 * 3. Blocks localhost, *.local, *.internal, and literal private IPs.
 * 4. Resolves DNS and verifies EVERY resolved IP is public (stops DNS rebinding / nip.io tricks).
 */
async function validatePublicUrl(
  rawUrl: string,
  deadlineMs: number
): Promise<URL | null> {
  let candidate = rawUrl.trim();
  if (!candidate) return null;

  // Allow bare hostnames like "www.amazon.in/dp/..." by defaulting to https://
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/:?#]|$)/.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  // Only allow standard web protocols
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  // Disallow embedded username/password in URLs
  if (parsed.username || parsed.password) {
    return null;
  }

  // Normalize hostname (strip brackets from IPv6 literals and trailing dots)
  const hostname = parsed.hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();

  if (!hostname) return null;

  // Block known local / internal hostnames
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa")
  ) {
    return null;
  }

  // If the hostname is already an IP literal, validate it directly
  if (net.isIP(hostname) !== 0) {
    return isPrivateOrReservedIp(hostname) ? null : parsed;
  }

  // Require at least one dot for public internet hostnames (blocks bare intranet names like http://intranet)
  if (!hostname.includes(".")) {
    return null;
  }

  // Resolve DNS within our remaining timeout budget and reject if ANY IP is private
  const remainingMs = deadlineMs - Date.now();
  if (remainingMs <= 0) return null;

  try {
    const records = await Promise.race([
      dns.lookup(hostname, { all: true, verbatim: true }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("DNS timeout")), remainingMs)
      ),
    ]);

    if (!records || records.length === 0) {
      return null;
    }

    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        return null;
      }
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Reads up to `maxBytes` from a Fetch response stream and decodes it as UTF-8 text.
 * Stops early once the byte cap is reached so huge pages cannot exhaust memory.
 */
async function readResponseUpToLimit(
  response: Response,
  maxBytes: number
): Promise<string> {
  if (!response.body) {
    return "";
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done || !value) break;

      const remaining = maxBytes - totalBytes;
      if (value.byteLength >= remaining) {
        chunks.push(value.subarray(0, remaining));
        totalBytes += remaining;
        await reader.cancel().catch(() => { });
        break;
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

/**
 * Decodes common HTML entities (named + decimal + hex) into plain text.
 */
function decodeHtmlEntities(input: string): string {
  const namedEntities: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    ndash: "-",
    mdash: "—",
    lsquo: "'",
    rsquo: "'",
    ldquo: '"',
    rdquo: '"',
    hellip: "...",
    trade: "™",
    reg: "®",
    copy: "©",
    bull: "•",
    inr: "₹",
  };

  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    if (entity.startsWith("#")) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return namedEntities[entity.toLowerCase()] ?? match;
  });
}

/**
 * Strips HTML tags, decodes entities, collapses whitespace, and trims to a max length.
 */
function cleanText(raw: unknown, maxLength: number): string | null {
  if (typeof raw !== "string") return null;

  const cleaned = decodeHtmlEntities(raw.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return null;
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * Resolves a possibly relative or protocol-relative image URL against the page URL.
 * Rejects non-http(s) URLs (like data: or javascript:).
 */
function resolveImageUrl(raw: unknown, baseUrl: string): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = decodeHtmlEntities(raw).trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    const href = resolved.toString();
    return href.length <= MAX_IMAGE_URL_LENGTH ? href : null;
  } catch {
    return null;
  }
}

/**
 * Extracts a positive numeric price from strings like "₹24,999.00", "1,29,990", "49.99", or numbers.
 */
function parsePriceValue(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0 || raw > 9999999999) return null;
    return Math.round(raw * 100) / 100;
  }

  if (typeof raw !== "string") return null;

  // Match the first numeric price-like sequence (supports commas and decimals)
  const match = raw.replace(/\s+/g, "").match(/(\d[\d,.\s]*\d|\d+)/);
  if (!match) return null;

  let token = match[1];

  // If the string uses European decimals like "1.299,50" (comma followed by 2 digits at end)
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})$/.test(token)) {
    token = token.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+,\d{2}$/.test(token)) {
    // e.g. "49,99"
    token = token.replace(",", ".");
  } else {
    // Standard INR / USD format: strip thousands commas (e.g. "1,29,999.00")
    token = token.replace(/,/g, "");
  }

  const parsed = Number(token);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 9999999999) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}

/**
 * Normalizes a 3-letter ISO currency code (e.g. "inr" -> "INR") or common currency symbol.
 */
function parseCurrencyCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = decodeHtmlEntities(raw).trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(cleaned)) {
    return cleaned;
  }
  if (cleaned.includes("₹") || cleaned === "RS." || cleaned === "RS") return "INR";
  if (cleaned === "S$" || cleaned === "SG$") return "SGD";
  if (cleaned === "A$" || cleaned === "AU$") return "AUD";
  if (cleaned === "C$" || cleaned === "CA$") return "CAD";
  if (cleaned === "US$" || cleaned === "$") return "USD";
  if (cleaned.includes("€")) return "EUR";
  if (cleaned.includes("£")) return "GBP";
  if (cleaned.includes("¥")) return "JPY";
  return null;
}

/**
 * Infers currency from well-known regional e-commerce hostnames as a last resort
 * when a price was extracted without an explicit currency code.
 */
function inferCurrencyFromUrl(pageUrl: string): string | null {
  try {
    const host = new URL(pageUrl).hostname.toLowerCase();
    if (
      host.endsWith(".in") ||
      host.endsWith("flipkart.com") ||
      host.endsWith("myntra.com") ||
      host.endsWith("nykaa.com") ||
      host.endsWith("ajio.com") ||
      host.endsWith("meesho.com") ||
      host.endsWith("croma.com") ||
      host.endsWith("tatacliq.com")
    ) {
      return "INR";
    }
    if (host.endsWith(".co.uk")) return "GBP";
    if (host.endsWith(".co.jp")) return "JPY";
    if (host.endsWith(".com.au")) return "AUD";
    if (host.endsWith(".ca")) return "CAD";
    if (host.endsWith(".sg")) return "SGD";
    if (host.endsWith(".ae")) return "AED";
    if (
      host.endsWith(".de") ||
      host.endsWith(".fr") ||
      host.endsWith(".es") ||
      host.endsWith(".it") ||
      host.endsWith(".nl")
    ) {
      return "EUR";
    }
  } catch {
    // Ignore invalid URL
  }
  return null;
}

/**
 * Parses attributes from an HTML opening tag like `<meta property="og:title" content="Shoes" />`.
 */
function parseTagAttributes(tagHtml: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex =
    /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tagHtml)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = value;
  }

  return attrs;
}

/**
 * Extracts key/value metadata from all `<meta ...>` tags and the `<title>` element.
 */
function extractMetaTags(html: string): {
  meta: Map<string, string>;
  pageTitle: string | null;
} {
  const meta = new Map<string, string>();
  const metaTagRegex = /<meta\b[^>]*>/gi;

  let match: RegExpExecArray | null;
  while ((match = metaTagRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(match[0]);
    const content = attrs.content?.trim();
    if (!content) continue;

    // Support property="og:...", name="twitter:...", and itemprop="price"
    const keys = [attrs.property, attrs.name, attrs.itemprop]
      .filter((k): k is string => Boolean(k))
      .map((k) => k.toLowerCase().trim());

    for (const key of keys) {
      if (!meta.has(key)) {
        meta.set(key, content);
      }
    }
  }

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? cleanText(titleMatch[1], MAX_TITLE_LENGTH) : null;

  return { meta, pageTitle };
}

/**
 * Helper to pull an image URL string out of the various shapes JSON-LD allows:
 * string | string[] | { url: string } | { contentUrl: string } | Array<object>
 */
function extractJsonLdImage(imageField: unknown, baseUrl: string): string | null {
  if (!imageField) return null;

  if (typeof imageField === "string") {
    return resolveImageUrl(imageField, baseUrl);
  }

  if (Array.isArray(imageField)) {
    for (const entry of imageField) {
      const found = extractJsonLdImage(entry, baseUrl);
      if (found) return found;
    }
    return null;
  }

  if (typeof imageField === "object") {
    const record = imageField as Record<string, unknown>;
    return (
      resolveImageUrl(record.url, baseUrl) ??
      resolveImageUrl(record.contentUrl, baseUrl) ??
      resolveImageUrl(record.thumbnailUrl, baseUrl)
    );
  }

  return null;
}

/**
 * Helper to extract price and currency from a JSON-LD Offer or AggregateOffer.
 */
function extractJsonLdOffer(offersField: unknown): {
  price: number | null;
  currency: string | null;
} {
  if (!offersField) return { price: null, currency: null };

  const offerList = Array.isArray(offersField) ? offersField : [offersField];

  for (const item of offerList) {
    if (!item || typeof item !== "object") continue;
    const offer = item as Record<string, unknown>;

    const rawPriceSpecs = Array.isArray(offer.priceSpecification)
      ? offer.priceSpecification
      : offer.priceSpecification && typeof offer.priceSpecification === "object"
        ? [offer.priceSpecification]
        : [];

    let specPrice: number | null = null;
    let specCurrency: string | null = null;
    for (const entry of rawPriceSpecs) {
      if (!entry || typeof entry !== "object") continue;
      const spec = entry as Record<string, unknown>;
      if (specPrice === null) {
        specPrice =
          parsePriceValue(spec.price) ??
          parsePriceValue(spec.minPrice) ??
          parsePriceValue(spec.maxPrice);
      }
      if (!specCurrency) {
        specCurrency = parseCurrencyCode(spec.priceCurrency);
      }
    }

    const price =
      parsePriceValue(offer.price) ??
      parsePriceValue(offer.lowPrice) ??
      specPrice ??
      parsePriceValue(offer.highPrice);

    const currency =
      parseCurrencyCode(offer.priceCurrency) ?? specCurrency;

    if (price !== null) {
      return { price, currency };
    }

    // Some AggregateOffers nest individual offers inside `offers`
    if (offer.offers) {
      const nested = extractJsonLdOffer(offer.offers);
      if (nested.price !== null) return nested;
    }
  }

  return { price: null, currency: null };
}

/**
 * Recursively searches parsed JSON-LD structures (including @graph arrays)
 * for the first schema.org Product object.
 */
function findProductNode(node: unknown, depth = 0): Record<string, unknown> | null {
  if (!node || typeof node !== "object" || depth > 6) return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProductNode(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  const rawType = record["@type"];
  const types = Array.isArray(rawType) ? rawType : [rawType];

  const isProduct = types.some(
    (t) =>
      typeof t === "string" &&
      (t === "Product" ||
        t.endsWith("/Product") ||
        t === "ProductGroup" ||
        t === "IndividualProduct")
  );

  if (isProduct) {
    return record;
  }

  // Check common container keys like @graph, mainEntity, itemOffered
  for (const key of ["@graph", "mainEntity", "itemOffered", "about"]) {
    if (record[key]) {
      const found = findProductNode(record[key], depth + 1);
      if (found) return found;
    }
  }

  return null;
}

/**
 * Parses all `<script type="application/ld+json">` blocks looking for Product schema.
 */
function extractJsonLdProduct(html: string, baseUrl: string): LinkPreviewData {
  const result: LinkPreviewData = {
    title: null,
    description: null,
    image: null,
    price: null,
    currency: null,
  };

  const scriptRegex =
    /<script\b[^>]*type\s*=\s*(?:"application\/ld\+json[^"]*"|'application\/ld\+json[^']*'|application\/ld\+json\b)[^>]*>([\s\S]*?)<\/script>/gi;

  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null) {
    const jsonText = match[1].trim();
    if (!jsonText) continue;

    try {
      const parsed = JSON.parse(jsonText);
      const product = findProductNode(parsed);
      if (!product) continue;

      // Support ProductGroup schemas where image/offers live inside hasVariant
      const variants = Array.isArray(product.hasVariant)
        ? product.hasVariant
        : product.hasVariant && typeof product.hasVariant === "object"
          ? [product.hasVariant]
          : [];
      const firstVariant =
        variants.find((v) => v && typeof v === "object") as
        | Record<string, unknown>
        | undefined;

      if (!result.title) {
        result.title =
          cleanText(product.name, MAX_TITLE_LENGTH) ??
          cleanText(firstVariant?.name, MAX_TITLE_LENGTH);
      }
      if (!result.description) {
        result.description =
          cleanText(product.description, MAX_DESCRIPTION_LENGTH) ??
          cleanText(firstVariant?.description, MAX_DESCRIPTION_LENGTH);
      }
      if (!result.image) {
        result.image =
          extractJsonLdImage(product.image, baseUrl) ??
          extractJsonLdImage(firstVariant?.image, baseUrl);
      }
      if (result.price === null) {
        const offer = extractJsonLdOffer(
          product.offers ?? firstVariant?.offers
        );
        result.price = offer.price;
        if (!result.currency && offer.currency) {
          result.currency = offer.currency;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks and keep checking the rest
    }
  }

  return result;
}

/**
 * Fallback image extraction from HTML tags when JSON-LD and OG/Twitter tags have no image:
 * - <link rel="image_src" href="...">
 * - Amazon-style <img id="landingImage" data-old-hires="..." data-a-dynamic-image="...">
 * - Microdata <img itemprop="image" src="...">
 */
function extractFallbackHtmlImage(html: string, baseUrl: string): string | null {
  // 1. <link rel="image_src" href="...">
  const linkRegex = /<link\b[^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(linkMatch[0]);
    if (attrs.rel?.toLowerCase() === "image_src" && attrs.href) {
      const resolved = resolveImageUrl(attrs.href, baseUrl);
      if (resolved) return resolved;
    }
  }

  // 2. Product <img> tags with id="landingImage" or itemprop="image"
  const imgRegex = /<img\b[^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRegex.exec(html)) !== null) {
    const attrs = parseTagAttributes(imgMatch[0]);
    const isProductImg =
      attrs.id === "landingImage" ||
      attrs.id === "imgBlkFront" ||
      attrs.itemprop?.toLowerCase() === "image";

    if (!isProductImg) continue;

    // Amazon high-res attribute
    if (attrs["data-old-hires"]) {
      const resolved = resolveImageUrl(attrs["data-old-hires"], baseUrl);
      if (resolved) return resolved;
    }

    // Amazon dynamic image JSON map: {"https://...":[500,500], ...}
    if (attrs["data-a-dynamic-image"]) {
      try {
        const dynamicMap = JSON.parse(
          decodeHtmlEntities(attrs["data-a-dynamic-image"])
        ) as Record<string, unknown>;
        const firstUrl = Object.keys(dynamicMap)[0];
        if (firstUrl) {
          const resolved = resolveImageUrl(firstUrl, baseUrl);
          if (resolved) return resolved;
        }
      } catch {
        // Ignore malformed JSON attribute
      }
    }

    const srcCandidate = attrs.src ?? attrs["data-src"];
    if (srcCandidate) {
      const resolved = resolveImageUrl(srcCandidate, baseUrl);
      if (resolved) return resolved;
    }
  }

  // 3. Embedded product gallery JSON (e.g. Amazon "hiRes" / "large" image URLs)
  const hiResMatch = html.match(/"hiRes"\s*:\s*"(https?:\/\/[^"]+)"/i);
  if (hiResMatch) {
    const resolved = resolveImageUrl(hiResMatch[1], baseUrl);
    if (resolved) return resolved;
  }

  return null;
}

/**
 * Fallback price/currency extraction from HTML markup when JSON-LD and meta tags omit price:
 * - Embedded product JSON ("priceAmount": 1991.00, "currencyCode": "INR")
 * - Amazon price spans (<span class="a-price-whole">1,991</span>)
 */
function extractFallbackHtmlPrice(html: string): {
  price: number | null;
  currency: string | null;
} {
  // 1. Embedded JSON price fields (used by Amazon, Flipkart, and similar storefronts)
  const priceAmountMatch = html.match(
    /"(?:priceAmount|finalPrice|sellingPrice|salePrice)"\s*:\s*["']?(\d+(?:\.\d{1,2})?)["']?/i
  );
  if (priceAmountMatch) {
    const price = parsePriceValue(priceAmountMatch[1]);
    if (price !== null) {
      // Look near the matched price for currencyCode (e.g. "INR", "USD")
      const start = Math.max(0, (priceAmountMatch.index ?? 0) - 200);
      const end = Math.min(html.length, (priceAmountMatch.index ?? 0) + 400);
      const snippet = html.slice(start, end);
      const currencyMatch = snippet.match(
        /"(?:currencyCode|currency|priceCurrency)"\s*:\s*"([A-Z]{3})"/i
      );
      return {
        price,
        currency: parseCurrencyCode(currencyMatch?.[1]),
      };
    }
  }

  // 2. Amazon-style visible price spans (<span class="a-price-whole">1,991</span>)
  const wholeMatch = html.match(
    /class\s*=\s*["'][^"']*\ba-price-whole\b[^"']*["'][^>]*>([\d,]+)/i
  );
  if (wholeMatch) {
    const start = wholeMatch.index ?? 0;
    const aroundWhole = html.slice(Math.max(0, start - 200), start + 250);
    const afterWhole = html.slice(start, start + 250);
    const fractionMatch = afterWhole.match(
      /class\s*=\s*["'][^"']*\ba-price-fraction\b[^"']*["'][^>]*>(\d{1,2})/i
    );
    const symbolMatch = aroundWhole.match(
      /class\s*=\s*["'][^"']*\ba-price-symbol\b[^"']*["'][^>]*>([^<]+)</i
    );
    const combined = fractionMatch
      ? `${wholeMatch[1]}.${fractionMatch[1]}`
      : wholeMatch[1];
    const price = parsePriceValue(combined);
    if (price !== null) {
      return {
        price,
        currency: parseCurrencyCode(symbolMatch?.[1]),
      };
    }
  }

  return { price: null, currency: null };
}

/**
 * Combines JSON-LD Product schema, Open Graph tags, Twitter cards, and standard HTML meta tags.
 */
export function parseProductMetadata(
  html: string,
  pageUrl: string
): LinkPreviewData {
  const jsonLd = extractJsonLdProduct(html, pageUrl);
  const { meta, pageTitle } = extractMetaTags(html);

  // Title: prefer structured product name, then Open Graph, Twitter, and <title>
  const title =
    jsonLd.title ??
    cleanText(meta.get("og:title"), MAX_TITLE_LENGTH) ??
    cleanText(meta.get("twitter:title"), MAX_TITLE_LENGTH) ??
    pageTitle;

  // Description: prefer Open Graph / Twitter / meta description (usually cleaner), then JSON-LD
  const description =
    cleanText(meta.get("og:description"), MAX_DESCRIPTION_LENGTH) ??
    cleanText(meta.get("twitter:description"), MAX_DESCRIPTION_LENGTH) ??
    cleanText(meta.get("description"), MAX_DESCRIPTION_LENGTH) ??
    jsonLd.description;

  // Image: prefer JSON-LD product image, then Open Graph, Twitter, microdata, and HTML fallbacks
  const image =
    jsonLd.image ??
    resolveImageUrl(meta.get("og:image:secure_url"), pageUrl) ??
    resolveImageUrl(meta.get("og:image"), pageUrl) ??
    resolveImageUrl(meta.get("og:image:url"), pageUrl) ??
    resolveImageUrl(meta.get("twitter:image"), pageUrl) ??
    resolveImageUrl(meta.get("twitter:image:src"), pageUrl) ??
    resolveImageUrl(meta.get("image"), pageUrl) ??
    extractFallbackHtmlImage(html, pageUrl);

  // Twitter card sometimes stores price in twitter:label1="Price" / twitter:data1="₹999"
  let twitterPrice: number | null = null;
  const label1 = meta.get("twitter:label1")?.toLowerCase();
  const label2 = meta.get("twitter:label2")?.toLowerCase();
  if (label1?.includes("price")) {
    twitterPrice = parsePriceValue(meta.get("twitter:data1"));
  } else if (label2?.includes("price")) {
    twitterPrice = parsePriceValue(meta.get("twitter:data2"));
  }

  // Fallback HTML price/currency when structured meta tags omit them (e.g. Amazon)
  const fallbackPrice = extractFallbackHtmlPrice(html);

  // Price: prefer JSON-LD offer price, then Open Graph / product meta tags, then HTML fallback
  const price =
    jsonLd.price ??
    parsePriceValue(meta.get("product:price:amount")) ??
    parsePriceValue(meta.get("product:sale_price:amount")) ??
    parsePriceValue(meta.get("og:price:amount")) ??
    parsePriceValue(meta.get("price")) ??
    twitterPrice ??
    fallbackPrice.price;

  // Currency: prefer JSON-LD currency, then Open Graph / product meta tags, HTML fallback, or regional domain
  const currency =
    jsonLd.currency ??
    parseCurrencyCode(meta.get("product:price:currency")) ??
    parseCurrencyCode(meta.get("og:price:currency")) ??
    parseCurrencyCode(meta.get("pricecurrency")) ??
    fallbackPrice.currency ??
    (price !== null ? inferCurrencyFromUrl(pageUrl) : null);

  return {
    title,
    description,
    image,
    price,
    currency,
  };
}

/**
 * Returns true if the title is missing or matches known CAPTCHA / anti-bot / error page titles.
 */
function isBlockedTitle(title: string | null): boolean {
      if (!title) return true;
      const trimmed = title.trim();
      if (!trimmed) return true;
      return BOT_BLOCK_TITLE_PATTERNS.some((pattern) => pattern.test(trimmed));
    }

/**
 * Returns true if an image URL looks like a CAPTCHA or anti-bot challenge asset.
 */
function isBlockedImage(imageUrl: string | null): boolean {
      if (!imageUrl) return false;
      return BOT_BLOCK_IMAGE_PATTERNS.some((pattern) => pattern.test(imageUrl));
    }

/**
 * Returns true if a description looks like an anti-bot or CAPTCHA prompt.
 */
function isBlockedDescription(description: string | null): boolean {
      if (!description) return false;
      return BOT_BLOCK_DESCRIPTION_PATTERNS.some((pattern) =>
        pattern.test(description)
      );
    }

  /**
   * Detects unmistakable CAPTCHA / anti-bot interstitial HTML bodies.
   */
  function isBotChallengeHtml(html: string): boolean {
    if (BOT_CHALLENGE_HTML_PATTERNS.some((pattern) => pattern.test(html))) {
      return true;
    }
    // Small Imperva/Incapsula JS challenge shells
    if (html.length < 20000 && /_Incapsula_Resource/i.test(html)) {
      return true;
    }
    return false;
  }

  /**
   * Strips block-page titles, descriptions, and images so they are never treated as valid product data.
   */
    function sanitizePreviewData(data: LinkPreviewData): LinkPreviewData {
      const titleBlocked = data.title !== null && isBlockedTitle(data.title);
      const title = titleBlocked ? null : data.title;
      const description =
        titleBlocked || isBlockedDescription(data.description)
          ? null
          : data.description;
      const image = isBlockedImage(data.image) ? null : data.image;

        return {
          title,
          description,
          image,
          price: data.price,
          currency: data.currency,
        };
      }

      /**
       * Merges fallback metadata with any valid fields already extracted by the primary fetcher.
       */
      function mergePreviewData(
        primary: LinkPreviewData | null,
        fallback: LinkPreviewData
      ): LinkPreviewData {
        if (!primary) return fallback;

        const price = primary.price ?? fallback.price;
        const currency =
          primary.price !== null
            ? primary.currency ?? fallback.currency
            : fallback.price !== null
              ? fallback.currency ?? primary.currency
              : primary.currency ?? fallback.currency;

        return {
          title: primary.title ?? fallback.title,
          description: primary.description ?? fallback.description,
          image: primary.image ?? fallback.image,
          price,
          currency,
        };
      }

      /**
       * Formats a URL for server logs without query strings, fragments, or credentials.
       */
      function sanitizeUrlForLog(target: string | URL): string {
        try {
          const parsed = typeof target === "string" ? new URL(target) : target;
          return `${parsed.origin}${parsed.pathname}`;
        } catch {
          return String(target).split(/[?#]/)[0].slice(0, 200);
        }
      }

      interface MicrolinkAsset {
        url?: string | null;
      }

      interface MicrolinkApiResponse {
        status?: string;
        statusCode?: number;
        code?: string;
        message?: string;
        data?: {
          title?: string | null;
          description?: string | null;
          url?: string | null;
          image?: MicrolinkAsset | string | null;
        } | null;
      }

      function extractMicrolinkImageUrl(
        imageField: unknown,
        baseUrl: string
      ): string | null {
        if (!imageField) return null;
        if (typeof imageField === "string") {
          return resolveImageUrl(imageField, baseUrl);
        }
        if (typeof imageField === "object") {
          const record = imageField as Record<string, unknown>;
          return resolveImageUrl(record.url, baseUrl);
        }
        return null;
      }

      type MicrolinkResult =
        | { ok: true; data: LinkPreviewData }
        | { ok: false; reason: string };

      /**
       * Fallback metadata fetcher using Microlink Pro (server-side only).
       * Must ONLY be called with URLs that have already passed validatePublicUrl SSRF checks.
       */
      async function fetchFromMicrolink(targetUrl: string): Promise<MicrolinkResult> {
        const apiKey = process.env.MICROLINK_API_KEY?.trim();
        if (!apiKey) {
          return { ok: false, reason: "missing_api_key" };
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), MICROLINK_TIMEOUT_MS);

        try {
          const endpoint = `${MICROLINK_ENDPOINT}?url=${encodeURIComponent(targetUrl)}`;
          const response = await fetch(endpoint, {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
            headers: {
              "x-api-key": apiKey,
              Accept: "application/json",
            },
          });

          const payload = (await response
            .json()
            .catch(() => null)) as MicrolinkApiResponse | null;

          if (!response.ok) {
            const code = payload?.code?.toUpperCase();
            if (response.status === 429 || code === "ERATE" || code === "ECONCURRENCY") {
              return { ok: false, reason: "microlink_quota_exceeded" };
            }
            if (
              response.status === 401 ||
              response.status === 403 ||
              code === "EAUTH" ||
              code === "EPRO"
            ) {
              return { ok: false, reason: "microlink_auth_error" };
            }
            return { ok: false, reason: `microlink_http_${response.status}` };
          }

          if (!payload || payload.status !== "success" || !payload.data) {
            const code = payload?.code?.toUpperCase();
            if (code === "ERATE" || code === "ECONCURRENCY") {
              return { ok: false, reason: "microlink_quota_exceeded" };
            }
            if (code === "EAUTH" || code === "EPRO") {
              return { ok: false, reason: "microlink_auth_error" };
            }
            return {
              ok: false,
              reason: code
                ? `microlink_${code.toLowerCase()}`
                : `microlink_status_${payload?.status ?? "invalid"}`,
            };
          }

          // Reject if the target site returned an HTTP error or block status to Microlink
          if (
            typeof payload.statusCode === "number" &&
            (BLOCKED_HTTP_STATUSES.has(payload.statusCode) || payload.statusCode >= 400)
          ) {
            return {
              ok: false,
              reason: `microlink_target_status_${payload.statusCode}`,
            };
          }

          const baseUrl =
            typeof payload.data.url === "string" && payload.data.url.trim()
              ? payload.data.url.trim()
              : targetUrl;

          const rawTitle = cleanText(payload.data.title, MAX_TITLE_LENGTH);
          const rawDescription = cleanText(
            payload.data.description,
            MAX_DESCRIPTION_LENGTH
          );
          const rawImage = extractMicrolinkImageUrl(payload.data.image, baseUrl);

          if (
            (rawTitle !== null && isBlockedTitle(rawTitle)) ||
            isBlockedDescription(rawDescription)
          ) {
            return { ok: false, reason: "microlink_bot_block_page" };
          }

          const sanitized = sanitizePreviewData({
            title: rawTitle,
            description: rawDescription,
            image: rawImage,
            price: null,
            currency: null,
          });

          return { ok: true, data: sanitized };
        } catch (error) {
          if (
            controller.signal.aborted ||
            (error instanceof Error && error.name === "AbortError")
          ) {
            return { ok: false, reason: "microlink_timeout" };
          }
          return { ok: false, reason: "microlink_network_error" };
        } finally {
          clearTimeout(timeoutId);
        }
      }

      type PrimaryFetchOutcome =
        | { kind: "success"; data: LinkPreviewData; finalUrl: URL }
        | { kind: "rejected"; reason: string }
        | { kind: "hard_failure"; reason: string; finalUrl: URL }
        | {
          kind: "fallback_eligible";
          reason: string;
          finalUrl: URL;
          partialData: LinkPreviewData | null;
        };

      /**
       * Primary direct server-side fetcher with manual SSRF-checked redirects,
       * a 10s timeout, and a 3 MB HTML read cap.
       */
      async function fetchPrimaryLinkPreview(
        initialUrl: URL,
        deadlineMs: number
      ): Promise<PrimaryFetchOutcome> {
        let currentUrl = initialUrl;

        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort(),
          Math.max(100, deadlineMs - Date.now())
        );

        try {
          let response: Response | null = null;

          // Follow up to MAX_REDIRECTS manually so every redirect target is SSRF-checked
          for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
            response = await fetch(currentUrl.toString(), {
              method: "GET",
              redirect: "manual",
              cache: "no-store",
              signal: controller.signal,
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                Accept:
                  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
                "Accept-Language": "en-IN,en-US;q=0.9,en;q=0.8",
                "Sec-Fetch-Dest": "document",
                "Sec-Fetch-Mode": "navigate",
                "Sec-Fetch-Site": "none",
                "Sec-Fetch-User": "?1",
                "Upgrade-Insecure-Requests": "1",
                "Cache-Control": "no-cache",
              },
            });

            // Check for 3xx redirects
            if (response.status >= 300 && response.status < 400) {
              const location = response.headers.get("location");
              // Discard body stream cleanly before following redirect
              await response.body?.cancel().catch(() => { });

              if (!location || hop === MAX_REDIRECTS) {
                return {
                  kind: "hard_failure",
                  reason: !location ? "redirect_missing_location" : "too_many_redirects",
                  finalUrl: currentUrl,
                };
              }

              let nextRawUrl: string;
              try {
                nextRawUrl = new URL(location, currentUrl).toString();
              } catch {
                return {
                  kind: "hard_failure",
                  reason: "redirect_invalid_url",
                  finalUrl: currentUrl,
                };
              }

              const validatedNext = await validatePublicUrl(nextRawUrl, deadlineMs);
              if (!validatedNext) {
                return { kind: "rejected", reason: "redirect_ssrf_blocked" };
              }

              currentUrl = validatedNext;
              continue;
            }

            break;
          }

            if (!response) {
              return {
                kind: "fallback_eligible",
                reason: "empty_response",
                finalUrl: currentUrl,
                partialData: null,
              };
            }

            if (!response.ok) {
              await response.body?.cancel().catch(() => { });
              if (BLOCKED_HTTP_STATUSES.has(response.status)) {
                return {
                  kind: "fallback_eligible",
                  reason: `blocked_status_${response.status}`,
                  finalUrl: currentUrl,
                  partialData: null,
                };
              }
              return {
                kind: "hard_failure",
                reason: `http_status_${response.status}`,
                finalUrl: currentUrl,
              };
            }

            // Only parse HTML responses (ignore PDFs, images, ZIPs, JSON APIs, etc.)
            const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
            if (
              contentType &&
              !contentType.includes("text/html") &&
              !contentType.includes("application/xhtml+xml")
            ) {
              await response.body?.cancel().catch(() => { });
              return {
                kind: "hard_failure",
                reason: "non_html_content_type",
                finalUrl: currentUrl,
              };
            }

            // Read only up to MAX_RESPONSE_BYTES of HTML
            const html = await readResponseUpToLimit(response, MAX_RESPONSE_BYTES);
            if (!html.trim()) {
              return {
                kind: "fallback_eligible",
                reason: "no_usable_title",
                finalUrl: currentUrl,
                partialData: null,
              };
            }

            const rawData = parseProductMetadata(html, currentUrl.toString());
            const hasBlockedTitle =
              rawData.title !== null && isBlockedTitle(rawData.title);

              // If the site served a CAPTCHA / anti-bot wall, discard block-page fields and use fallback
              if (
                isBotChallengeHtml(html) ||
                hasBlockedTitle ||
                isBlockedDescription(rawData.description)
              ) {
                return {
                  kind: "fallback_eligible",
                  reason: "bot_block_page",
                  finalUrl: currentUrl,
                  partialData: null,
                };
              }

              const sanitized = sanitizePreviewData(rawData);

              // Trigger fallback if no usable title was found, while preserving any valid fields we did extract
              if (!sanitized.title) {
                return {
                  kind: "fallback_eligible",
                  reason: "no_usable_title",
                  finalUrl: currentUrl,
                  partialData: sanitized,
                };
              }

              return {
                kind: "success",
                data: sanitized,
                finalUrl: currentUrl,
              };
            } catch (error) {
              // Handles timeouts (AbortError), network failures, TLS errors, etc.
              const isTimeout =
                controller.signal.aborted ||
                (error instanceof Error && error.name === "AbortError");
              return {
                kind: "fallback_eligible",
                reason: isTimeout ? "timeout" : "fetch_error",
                finalUrl: currentUrl,
                partialData: null,
              };
            } finally {
              clearTimeout(timeoutId);
            }
          }

          /**
           * Safely fetches a remote product page server-side and extracts its metadata.
           * Runs the direct fetcher first (with SSRF protection, manual redirect validation,
           * 10s timeout, and 3 MB HTML limit), and falls back to Microlink Pro only for
           * validated public URLs when the primary fetch is blocked, errors, times out,
           * hits a CAPTCHA/anti-bot page, or finds no usable title.
           */
          export async function fetchLinkPreview(
            rawUrl: string
          ): Promise<LinkPreviewResult> {
            const deadlineMs = Date.now() + FETCH_TIMEOUT_MS;

            const initialUrl = await validatePublicUrl(rawUrl, deadlineMs);
            if (!initialUrl) {
              console.warn("[link-preview]", {
                method: "primary",
                outcome: "rejected",
                reason: "invalid_or_ssrf_blocked_url",
              });
              return {
                ok: false,
                error: FRIENDLY_FETCH_ERROR,
                status: 400,
              };
            }

            const primary = await fetchPrimaryLinkPreview(initialUrl, deadlineMs);

            if (primary.kind === "success") {
              console.info("[link-preview]", {
                method: "primary",
                outcome: "success",
                url: sanitizeUrlForLog(primary.finalUrl),
              });
              return {
                ok: true,
                data: primary.data,
                status: 200,
              };
            }

            if (primary.kind === "rejected") {
              console.warn("[link-preview]", {
                method: "primary",
                outcome: "rejected",
                reason: primary.reason,
                url: sanitizeUrlForLog(initialUrl),
              });
              return {
                ok: false,
                error: FRIENDLY_FETCH_ERROR,
                status: 400,
              };
            }

            if (primary.kind === "hard_failure") {
              console.warn("[link-preview]", {
                method: "primary",
                outcome: "failed",
                primaryFailureReason: primary.reason,
                url: sanitizeUrlForLog(primary.finalUrl),
              });
              return {
                ok: false,
                error: FRIENDLY_FETCH_ERROR,
                status: 422,
              };
            }

            // Primary failed with a fallback-eligible reason on an SSRF-validated URL
            const safeLogUrl = sanitizeUrlForLog(primary.finalUrl);
            const microlink = await fetchFromMicrolink(primary.finalUrl.toString());

            if (!microlink.ok) {
              console.warn("[link-preview]", {
                method: "microlink",
                outcome: "failed",
                primaryFailureReason: primary.reason,
                fallbackFailureReason: microlink.reason,
                url: safeLogUrl,
              });
              return {
                ok: false,
                error: FRIENDLY_FETCH_ERROR,
                status: 422,
              };
            }

            const merged = mergePreviewData(primary.partialData, microlink.data);
            const hasUsableData = Boolean(
              merged.title ||
              merged.price !== null ||
              (merged.image && merged.description)
            );

            if (!hasUsableData) {
              console.warn("[link-preview]", {
                method: "microlink",
                outcome: "failed",
                primaryFailureReason: primary.reason,
                fallbackFailureReason: "microlink_no_usable_metadata",
                url: safeLogUrl,
              });
              return {
                ok: false,
                error: FRIENDLY_FETCH_ERROR,
                status: 422,
              };
            }

            console.info("[link-preview]", {
              method: "microlink",
              outcome: "success",
              primaryFailureReason: primary.reason,
              url: safeLogUrl,
            });

            return {
              ok: true,
              data: merged,
              status: 200,
            };
          }
