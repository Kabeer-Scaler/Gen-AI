import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createCatalogService,
  parseRamGB,
} from "../src/services/catalogService.js";
import { createShoppingTools } from "../src/tools/shoppingTools.js";
import { validateShoppingRequest } from "../src/utils/validation.js";
import {
  createShoppingAdvisorService,
  extractFinalAgentText,
} from "../src/services/shoppingAgent.js";
import { createApp } from "../src/app.js";

describe("catalogService deterministic business logic", () => {
  const catalog = createCatalogService();

  it("parses RAM strings safely and returns null when missing", () => {
    assert.equal(parseRamGB("16GB"), 16);
    assert.equal(parseRamGB(" 8 gb "), 8);
    assert.equal(parseRamGB(undefined), null);
  });

  it("searches existing and unknown products", () => {
    const mac = catalog.searchProduct("MacBook Air");
    assert.equal(mac.found, true);
    assert.equal(mac.product.price, 90000);

    const unknown = catalog.searchProduct("Gaming Console");
    assert.equal(unknown.found, false);
  });

  it("filters by category, inclusive maxPrice, and minRamGB with stock metadata", () => {
    const under60k = catalog.filterProducts({
      category: "laptop",
      maxPrice: 60000,
    });
    assert.equal(under60k.count, 3);
    assert.deepEqual(
      under60k.products.map((p) => p.name),
      ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]
    );

    const ram16Under60k = catalog.filterProducts({
      category: "laptop",
      maxPrice: 60000,
      minRamGB: 16,
    });
    assert.equal(ram16Under60k.count, 2);
    const dell = ram16Under60k.products.find((p) => p.name === "Dell Inspiron");
    assert.equal(dell.inStock, false);

    const ram32 = catalog.filterProducts({
      category: "laptop",
      minRamGB: 32,
    });
    assert.equal(ram32.count, 0);

    const accessoriesWithRam = catalog.filterProducts({
      category: "accessories",
      minRamGB: 8,
    });
    assert.equal(accessoriesWithRam.count, 0);
  });

  it("checks stock including zero-stock items", () => {
    const dell = catalog.checkStock("Dell Inspiron");
    assert.equal(dell.found, true);
    assert.equal(dell.inStock, false);
    assert.equal(dell.stock, 0);
  });

  it("calculates bundle totals and budget checks (bonus)", () => {
    const bundle = catalog.calculateBundleTotal({
      items: [
        { productName: "ASUS Vivobook", quantity: 1 },
        { productName: "Logitech Mouse", quantity: 1 },
        { productName: "Mechanical Keyboard", quantity: 1 },
      ],
      maxBudget: 60000,
    });
    assert.equal(bundle.valid, true);
    assert.equal(bundle.totalPrice, 60000);
    assert.equal(bundle.withinBudget, true);
    assert.equal(bundle.remainingBudget, 0);

    const outOfStockBundle = catalog.calculateBundleTotal({
      items: [{ productName: "Dell Inspiron", quantity: 1 }],
    });
    assert.equal(outOfStockBundle.valid, false);
  });
});

describe("createShoppingTools (Zod validation)", () => {
  const catalog = createCatalogService();
  const tools = createShoppingTools(catalog);
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

  it("invokes all custom tools with valid inputs", async () => {
    const mac = JSON.parse(
      await byName.search_product.invoke({ productName: "MacBook Air" })
    );
    assert.equal(mac.product.price, 90000);

    const laptops = JSON.parse(
      await byName.filter_products.invoke({
        category: "laptop",
        maxPrice: 60000,
        minRamGB: 16,
      })
    );
    assert.equal(laptops.count, 2);

    const stock = JSON.parse(
      await byName.check_stock.invoke({ productName: "Dell Inspiron" })
    );
    assert.equal(stock.inStock, false);

    const bundle = JSON.parse(
      await byName.calculate_bundle_total.invoke({
        items: [
          { productName: "ASUS Vivobook", quantity: 1 },
          { productName: "Logitech Mouse", quantity: 1 },
        ],
        maxBudget: 60000,
      })
    );
    assert.equal(bundle.totalPrice, 56500);
    assert.equal(bundle.withinBudget, true);
  });

  it("rejects invalid Zod arguments", async () => {
    await assert.rejects(() =>
      byName.search_product.invoke({ productName: "" })
    );
    await assert.rejects(() =>
      byName.filter_products.invoke({ category: "laptop", maxPrice: -100 })
    );
    await assert.rejects(() =>
      byName.calculate_bundle_total.invoke({
        items: [{ productName: "ASUS Vivobook", quantity: 0 }],
      })
    );
  });
});

describe("validateShoppingRequest & createShoppingAdvisorService", () => {
  it("validates prompt and extracts final AI text", () => {
    assert.equal(
      validateShoppingRequest({ prompt: "  Price of MacBook Air? " }).valid,
      true
    );
    assert.equal(validateShoppingRequest({ prompt: "   " }).valid, false);

    assert.equal(
      extractFinalAgentText({
        messages: [
          { role: "user", content: "Price?" },
          { role: "tool", content: '{"price":90000}' },
          { role: "ai", content: "MacBook Air costs INR 90,000." },
        ],
      }),
      "MacBook Air costs INR 90,000."
    );

    assert.throws(
      () =>
        createShoppingAdvisorService({
          geminiApiKey: "",
          tavilyApiKey: "valid",
        }),
      /GEMINI_API_KEY/
    );
    assert.throws(
      () =>
        createShoppingAdvisorService({
          geminiApiKey: "valid",
          tavilyApiKey: "",
        }),
      /TAVILY_API_KEY/
    );
  });
});

describe("POST /shopping/chat HTTP endpoint", () => {
  async function withServer(shoppingService, fn) {
    const app = createApp(shoppingService);
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    try {
      await fn(baseUrl);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }

  it("returns 200 and only { response } for valid prompt", async () => {
    const mockService = {
      async chat() {
        return "The ASUS Vivobook costs INR 55,000.";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/shopping/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Price of ASUS Vivobook?" }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.deepEqual(Object.keys(body), ["response"]);
    });
  });

  it("returns 400 and never calls agent for empty prompt", async () => {
    let called = false;
    const mockService = {
      async chat() {
        called = true;
        return "unused";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/shopping/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "   " }),
      });
      assert.equal(res.status, 400);
    });
    assert.equal(called, false);
  });

  it("returns generic 502 on upstream failure", async () => {
    const failingService = {
      async chat() {
        throw new Error("Sensitive upstream error");
      },
    };

    await withServer(failingService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/shopping/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Price of MacBook Air?" }),
      });
      assert.equal(res.status, 502);
      const body = await res.json();
      assert.doesNotMatch(body.error, /Sensitive upstream/);
    });
  });
});
