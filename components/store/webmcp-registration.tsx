"use client";

import { useEffect } from "react";

type WebMcpResult = {
  content: Array<{ type: "text"; text: string }>;
};

type WebMcpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<WebMcpResult>;
};

declare global {
  interface Navigator {
    modelContext?: {
      registerTool: (tool: WebMcpTool) => void;
    };
  }
}

let registered = false;

export function WebMcpRegistration() {
  useEffect(() => {
    const modelContext = navigator.modelContext;
    if (!modelContext || registered) return;

    modelContext.registerTool({
      name: "search_store_products",
      description:
        "Search Tulsimalas' public product catalogue and return current prices and availability. This tool is read-only.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Optional words to search for.",
          },
          category: {
            type: "string",
            description: "Optional product category slug.",
          },
        },
        additionalProperties: false,
      },
      execute: async (input) => {
        const search = new URLSearchParams();
        if (typeof input.query === "string") search.set("q", input.query);
        if (typeof input.category === "string") {
          search.set("category", input.category);
        }
        search.set("limit", "24");

        const response = await fetch(`/api/products?${search.toString()}`);
        if (!response.ok) {
          throw new Error("The public product catalogue could not be loaded.");
        }

        return {
          content: [{ type: "text", text: JSON.stringify(await response.json()) }],
        };
      },
    });
    registered = true;
  }, []);

  return null;
}
