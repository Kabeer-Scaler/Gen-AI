import { products as defaultProducts } from "../data/productsData.js";

const CATEGORY_ALIASES = Object.freeze({
  laptops: "laptop",
  accessory: "accessories",
});

/**
 * Safely parses numeric RAM capacity in GB from strings like "16GB".
 * Returns null if the product has no RAM field.
 *
 * @param {unknown} ramValue
 * @returns {number | null}
 */
export function parseRamGB(ramValue) {
  if (typeof ramValue !== "string") return null;
  const match = ramValue.trim().match(/^(\d+)\s*gb$/i);
  return match ? Number(match[1]) : null;
}

/**
 * Creates deterministic store catalog operations without mutating starter data.
 *
 * @param {Array<object>} [catalog]
 */
export function createCatalogService(catalog = defaultProducts) {
  const items = catalog.map((p) => ({ ...p }));

  function findMatchingProducts(rawName) {
    if (typeof rawName !== "string" || rawName.trim() === "") {
      return [];
    }
    const query = rawName.trim().toLowerCase();
    const exact = items.filter((p) => p.name.toLowerCase() === query);
    if (exact.length > 0) return exact;
    return items.filter((p) => p.name.toLowerCase().includes(query));
  }

  function searchProduct(productName) {
    const matches = findMatchingProducts(productName);
    if (matches.length === 0) {
      return {
        found: false,
        currency: "INR",
        query: typeof productName === "string" ? productName.trim() : "",
        message: `No product matching "${productName}" was found in the store catalog.`,
      };
    }

    const mapped = matches.map((p) => ({
      ...p,
      inStock: p.stock > 0,
    }));

    return {
      found: true,
      currency: "INR",
      product: mapped[0],
      matches: mapped,
    };
  }

  function filterProducts({ category, maxPrice, minRamGB } = {}) {
    if (typeof category !== "string" || category.trim() === "") {
      return {
        count: 0,
        currency: "INR",
        products: [],
        message: "A valid category is required.",
      };
    }

    const normalizedCat = category.trim().toLowerCase();
    const canonicalCat = CATEGORY_ALIASES[normalizedCat] ?? normalizedCat;

    const filtered = items
      .filter((p) => p.category.toLowerCase() === canonicalCat)
      .filter((p) =>
        typeof maxPrice === "number" && Number.isFinite(maxPrice)
          ? p.price <= maxPrice
          : true
      )
      .filter((p) => {
        if (typeof minRamGB !== "number" || !Number.isFinite(minRamGB)) {
          return true;
        }
        const ramGB = parseRamGB(p.ram);
        return ramGB !== null && ramGB >= minRamGB;
      })
      .map((p) => ({
        ...p,
        inStock: p.stock > 0,
      }));

    return {
      currency: "INR",
      category: canonicalCat,
      count: filtered.length,
      products: filtered,
    };
  }

  function checkStock(productName) {
    const matches = findMatchingProducts(productName);
    if (matches.length === 0) {
      return {
        found: false,
        query: typeof productName === "string" ? productName.trim() : "",
        message: `No product matching "${productName}" was found in the store catalog.`,
      };
    }

    const product = matches[0];
    return {
      found: true,
      name: product.name,
      stock: product.stock,
      inStock: product.stock > 0,
      status: product.stock > 0 ? "In stock" : "Out of stock",
    };
  }

  function calculateBundleTotal({ items: requestedItems, maxBudget } = {}) {
    if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
      return {
        valid: false,
        error: "At least one product item is required.",
      };
    }

    const lineItems = [];
    const issues = [];
    let totalPrice = 0;

    for (const reqItem of requestedItems) {
      const matches = findMatchingProducts(reqItem?.productName);
      const quantity = reqItem?.quantity ?? 1;

      if (!Number.isInteger(quantity) || quantity < 1) {
        return {
          valid: false,
          error: `Quantity for "${reqItem?.productName}" must be a positive integer.`,
        };
      }

      if (matches.length === 0) {
        issues.push(`Product "${reqItem?.productName}" was not found in store.`);
        continue;
      }

      const product = matches[0];
      const lineTotal = product.price * quantity;
      totalPrice += lineTotal;

      const sufficientStock = product.stock >= quantity;
      if (!sufficientStock) {
        issues.push(
          `${product.name} has insufficient stock (requested: ${quantity}, available: ${product.stock}).`
        );
      }

      lineItems.push({
        name: product.name,
        unitPrice: product.price,
        quantity,
        lineTotal,
        stock: product.stock,
        sufficientStock,
      });
    }

    const result = {
      valid: issues.length === 0 && lineItems.length === requestedItems.length,
      currency: "INR",
      lineItems,
      totalPrice,
      issues,
    };

    if (typeof maxBudget === "number" && Number.isFinite(maxBudget)) {
      result.maxBudget = maxBudget;
      result.withinBudget = totalPrice <= maxBudget;
      result.remainingBudget = maxBudget - totalPrice;
      result.exceedsBy = totalPrice > maxBudget ? totalPrice - maxBudget : 0;
    }

    return result;
  }

  return {
    searchProduct,
    filterProducts,
    checkStock,
    calculateBundleTotal,
  };
}
