/**
 * Capture the documentation screenshots from the running app.
 *
 *   npm run db:local     # terminal 1
 *   npm run dev          # terminal 2
 *   npm run screenshots  # terminal 3
 *
 * Uses the locally installed Chrome/Edge via puppeteer-core so the images are a
 * consistent 1440px wide regardless of the developer's window.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

import puppeteer from "puppeteer-core";

const BASE = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3000";
const OUT = resolve(process.cwd(), "docs", "screenshots");
const BROWSERS = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
];
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

const executablePath = BROWSERS.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error("Chrome or Edge is required for screenshots.");
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 980, deviceScaleFactor: 1 });

async function go(path, wait = 1200) {
  await page.goto(`${BASE}${path}`, { waitUntil: "load", timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(wait);
}

async function shot(name, options = {}) {
  const path = join(OUT, `${name}.png`);
  await page.screenshot({ path, ...options });
  console.log(`  captured ${name}.png`);
}

async function login(email, password) {
  await go("/login", 300);
  const result = await page.evaluate(
    async (loginEmail, loginPassword) => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      return { status: response.status, body: await response.text() };
    },
    email,
    password,
  );
  if (result.status !== 200) {
    throw new Error(`Login failed for ${email}: ${result.status} ${result.body}`);
  }
} 


console.log("Signing in as the demo customer…");
await login("customer@shopwave.pk", "Customer@123");

await go("/", 1500);
await shot("01-home");

await go("/products", 1200);
await page.evaluate(() => {
  const filters = [...document.querySelectorAll("button")].find((button) =>
    button.textContent?.trim().startsWith("Filters"),
  );
  filters?.click();
});
await sleep(500);
await shot("02-catalogue-filters");

await go("/products/velocity-running-shoes", 1200);
await shot("03-product-detail");
await shot("03b-product-detail-full", { fullPage: true });

// Seed a deterministic two-line cart for the bag and checkout screens.
await page.evaluate(async () => {
  const response = await fetch("/api/products?limit=4");
  const payload = await response.json();
  const items = payload.data.items.slice(0, 2).map((product) => ({
    productId: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    imageUrl: product.images?.[0]?.url ?? null,
    stock: product.stock,
    quantity: 1,
  }));
  window.localStorage.setItem("shopwave_cart_v1", JSON.stringify(items));
});

await go("/cart", 900);
await shot("04-cart");

await go("/checkout", 900);
await shot("05-checkout");

await go("/orders", 900);
await shot("06-orders");

const orderHref = await page.evaluate(() => {
  const link = [...document.querySelectorAll("a")].find((anchor) =>
    anchor.getAttribute("href")?.startsWith("/orders/"),
  );
  return link?.getAttribute("href") ?? null;
});
if (orderHref) {
  await go(orderHref, 900);
  await shot("07-order-tracking");
  await shot("07b-order-tracking-full", { fullPage: true });
}

console.log("Switching to the demo admin…");
await page.evaluate(async () => {
  await fetch("/api/auth/logout", { method: "POST" });
});
await login("admin@shopwave.pk", "Admin@123");

await go("/admin", 1800);
await shot("08-admin-dashboard");
await shot("08b-admin-dashboard-full", { fullPage: true });

await go("/admin/products", 1200);
await shot("09-admin-products");

await go("/admin/orders", 1200);
await shot("10-admin-orders");
await page.evaluate(() => {
  const view = [...document.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === "View",
  );
  view?.click();
});
await sleep(700);
await shot("11-admin-order-detail");

await go("/admin/customers", 1000);
await shot("12-admin-customers");

await go("/admin/reviews", 1000);
await shot("13-admin-reviews");

await browser.close();
console.log(`\nScreenshots written to ${OUT}`);
