import { tool } from "langchain";
import { z } from "zod";

/**
 * Creates the custom Zod-validated store tools bound to a catalog service.
 *
 * @param {ReturnType<import("../services/catalogService.js").createCatalogService>} catalogService
 */
export function createShoppingTools(catalogService) {
  const searchProductTool = tool(
    async ({ productName }) => {
      console.log(
        `[Tool: search_product] Input: ${JSON.stringify({ productName })}`
      );
      return JSON.stringify(catalogService.searchProduct(productName));
    },
    {
      name: "search_product",
      description:
        "Looks up a specific product by name in the internal store catalog, returning its store price (INR), category, RAM (if applicable), and stock.",
      schema: z.object({
        productName: z
          .string()
          .min(1)
          .describe("Name (or partial name) of the store product to look up."),
      }),
    }
  );

  const filterProductsTool = tool(
    async ({ category, maxPrice, minRamGB }) => {
      console.log(
        `[Tool: filter_products] Input: ${JSON.stringify({
          category,
          maxPrice,
          minRamGB,
        })}`
      );
      return JSON.stringify(
        catalogService.filterProducts({ category, maxPrice, minRamGB })
      );
    },
    {
      name: "filter_products",
      description:
        "Filters internal store products by category (e.g., laptop, accessories), optional inclusive maxPrice in INR, and optional minRamGB. Returns matching products with stock metadata.",
      schema: z.object({
        category: z
          .string()
          .min(1)
          .describe("Product category such as 'laptop' or 'accessories'."),
        maxPrice: z
          .number()
          .nonnegative()
          .optional()
          .describe("Optional inclusive maximum price in INR."),
        minRamGB: z
          .number()
          .positive()
          .optional()
          .describe("Optional minimum RAM capacity in GB (e.g., 16)."),
      }),
    }
  );

  const checkStockTool = tool(
    async ({ productName }) => {
      console.log(
        `[Tool: check_stock] Input: ${JSON.stringify({ productName })}`
      );
      return JSON.stringify(catalogService.checkStock(productName));
    },
    {
      name: "check_stock",
      description:
        "Checks whether a specific product is currently in stock in the store and returns its exact stock count.",
      schema: z.object({
        productName: z
          .string()
          .min(1)
          .describe("Name of the product to check stock availability for."),
      }),
    }
  );

  const calculateBundleTotalTool = tool(
    async ({ items, maxBudget }) => {
      console.log(
        `[Tool: calculate_bundle_total] Input: ${JSON.stringify({
          items,
          maxBudget,
        })}`
      );
      return JSON.stringify(
        catalogService.calculateBundleTotal({ items, maxBudget })
      );
    },
    {
      name: "calculate_bundle_total",
      description:
        "Bonus tool: calculates the combined store price in INR for a list of selected products and quantities, checks stock availability, and compares against an optional maxBudget.",
      schema: z.object({
        items: z
          .array(
            z.object({
              productName: z.string().min(1),
              quantity: z.number().int().positive(),
            })
          )
          .min(1)
          .describe("Selected products and positive integer quantities."),
        maxBudget: z
          .number()
          .nonnegative()
          .optional()
          .describe("Optional total budget in INR to check against."),
      }),
    }
  );

  return [
    searchProductTool,
    filterProductsTool,
    checkStockTool,
    calculateBundleTotalTool,
  ];
}
