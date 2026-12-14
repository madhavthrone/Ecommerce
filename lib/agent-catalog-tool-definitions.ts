export const publicCatalogTools = [
  {
    name: "search_products",
    title: "Search products",
    description:
      "Search the public Tulsimalas catalogue. Returns published product names, descriptions, prices, availability, and product links. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to search for." },
        categorySlug: {
          type: "string",
          description: "Optional category slug to filter by.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 24,
          description: "Maximum number of products to return.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_categories",
    title: "List categories",
    description: "List active public product categories. Read-only.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_product",
    title: "Get product",
    description:
      "Get a published product by SKU, including its current price and availability. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        sku: { type: "string", description: "The product SKU." },
      },
      required: ["sku"],
      additionalProperties: false,
    },
  },
] as const;
