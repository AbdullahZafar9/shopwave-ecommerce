/**
 * End-to-end smoke test for ShopWave.
 *
 *   npm run dev            # in one terminal
 *   npm run smoke          # in another
 *
 * Exercises the real HTTP surface: public pages, auth, catalogue, wishlist,
 * checkout (success + decline), cancellation, tracking and every admin page.
 */
const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";

let cookie = "";
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    redirect: "manual",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...(options.headers ?? {}),
    },
  });

  const setCookies = response.headers.getSetCookie?.() ?? [];
  for (const value of setCookies) {
    const pair = value.split(";")[0];
    if (pair) cookie = pair;
  }

  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // html page
  }

  return { status: response.status, text, json };
}

async function login(email, password) {
  cookie = "";
  const result = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  check(`POST /api/auth/login (${email})`, result.status === 200, `got ${result.status}`);
  return result;
}

async function main() {
  console.log(`\nShopWave smoke test → ${BASE}\n`);

  console.log("Public storefront");
  const home = await request("/");
  check("GET / returns the storefront", home.status === 200 && home.text.includes("ShopWave"));
  const catalogue = await request("/products");
  check("GET /products lists products", catalogue.status === 200 && catalogue.text.includes("products"));
  const apiProducts = await request("/api/products?limit=3");
  check("GET /api/products returns JSON", apiProducts.status === 200 && apiProducts.json?.data?.items?.length > 0);
  const product = apiProducts.json?.data?.items?.[0];
  const detail = await request(`/products/${product.slug}`);
  check("GET /products/[slug] renders", detail.status === 200 && detail.text.includes(product.name));
  const categories = await request("/api/categories");
  check("GET /api/categories", categories.status === 200 && categories.json?.data?.items?.length > 0);

  console.log("\nAuthentication");
  await login("customer@shopwave.pk", "Customer@123");
  const me = await request("/api/auth/me");
  check("GET /api/auth/me", me.status === 200 && me.json?.data?.email === "customer@shopwave.pk");
  const badLogin = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "customer@shopwave.pk", password: "wrong-password" }),
  });
  check("Rejects a bad password", badLogin.status === 401);

  console.log("\nCustomer area");
  for (const path of ["/orders", "/wishlist", "/checkout"]) {
    const page = await request(path);
    check(`GET ${path}`, page.status === 200);
  }

  const wishlistAdd = await request("/api/wishlist", {
    method: "POST",
    body: JSON.stringify({ productId: product.id }),
  });
  check("POST /api/wishlist", wishlistAdd.status === 201 || wishlistAdd.status === 200);
  const wishlistRemove = await request("/api/wishlist", {
    method: "DELETE",
    body: JSON.stringify({ productId: product.id }),
  });
  check("DELETE /api/wishlist", wishlistRemove.status === 200);

  console.log("\nCheckout");
  const shipping = {
    fullName: "Smoke Tester",
    phone: "+92 300 1234567",
    line1: "12 Test Street, Clifton",
    city: "Karachi",
    state: "Sindh",
    postalCode: "75600",
    country: "Pakistan",
  };

  const declined = await request("/api/orders", {
    method: "POST",
    body: JSON.stringify({
      items: [{ productId: product.id, quantity: 1 }],
      shipping,
      provider: "STRIPE",
      card: { number: "4000 0000 0000 0002", expiry: "12/29", cvc: "123" },
    }),
  });
  check("Declined test card returns 402", declined.status === 402, `got ${declined.status}`);

  const noCard = await request("/api/orders", {
    method: "POST",
    body: JSON.stringify({
      items: [{ productId: product.id, quantity: 1 }],
      shipping,
      provider: "STRIPE",
    }),
  });
  check("Card payment without details returns 422", noCard.status === 422, `got ${noCard.status}`);

  const cod = await request("/api/orders", {
    method: "POST",
    body: JSON.stringify({
      items: [{ productId: product.id, quantity: 1 }],
      shipping,
      provider: "COD",
      saveAddress: true,
    }),
  });
  check("COD order is created", cod.status === 201, `got ${cod.status}: ${cod.text.slice(0, 120)}`);
  const codOrder = cod.json?.data;

  if (codOrder) {
    const tracking = await request(`/orders/${codOrder.id}`);
    check("Order tracking page renders", tracking.status === 200 && tracking.text.includes(codOrder.orderNumber));
    const cancel = await request(`/api/orders/${codOrder.id}/cancel`, { method: "POST" });
    check("POST /api/orders/[id]/cancel", cancel.status === 200);
  }

  const stripe = await request("/api/orders", {
    method: "POST",
    body: JSON.stringify({
      items: [{ productId: product.id, quantity: 1 }],
      shipping,
      provider: "STRIPE",
      card: { number: "4242 4242 4242 4242", expiry: "12/29", cvc: "123" },
    }),
  });
  check("Successful test card creates a paid order", stripe.status === 201, `got ${stripe.status}`);
  check("Paid order status is PAID", stripe.json?.data?.status === "PAID");

  console.log("\nAdmin console");
  await login("admin@shopwave.pk", "Admin@123");
  for (const path of ["/admin", "/admin/products", "/admin/orders", "/admin/customers", "/admin/reviews"]) {
    const page = await request(path);
    check(`GET ${path}`, page.status === 200);
  }

  const forbidden = await request("/api/admin/products", {
    method: "POST",
    body: JSON.stringify({ name: "x" }),
  });
  check("Admin API validates payloads (422)", forbidden.status === 422, `got ${forbidden.status}`);

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
