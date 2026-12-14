"use client";

import { useEffect } from "react";
import { publicCatalogTools } from "@/lib/agent-catalog-tool-definitions";

type ModelContextTool = {
  name: string;
  title?: string;
  description: string;
  inputSchema: object;
  annotations?: { readOnlyHint?: boolean };
  execute: (
    input: Record<string, unknown>,
    options: { signal: AbortSignal },
  ) => Promise<unknown>;
};

type ModelContextApi = {
  registerTool(
    tool: ModelContextTool,
    options?: { signal: AbortSignal },
  ): Promise<void>;
  waitForToolsUntil?(promise: Promise<unknown>): void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

let nextRequestId = 0;

async function callCatalogTool(
  name: string,
  arguments_: Record<string, unknown>,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch("/api/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: ++nextRequestId,
      method: "tools/call",
      params: { name, arguments: arguments_ },
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Catalogue request failed with status ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new Error("Catalogue returned an invalid response.");
  }

  if (isRecord(payload.error)) {
    throw new Error("Catalogue request could not be completed.");
  }

  const result = payload.result;
  if (!isRecord(result)) {
    throw new Error("Catalogue returned an invalid response.");
  }

  if (result.isError === true) {
    throw new Error("Catalogue request could not be completed.");
  }

  const content = Array.isArray(result.content) ? result.content : [];
  const text = content.find(
    (item) => isRecord(item) && item.type === "text",
  );
  if (!isRecord(text) || typeof text.text !== "string") {
    throw new Error("Catalogue returned an invalid response.");
  }

  try {
    return JSON.parse(text.text) as unknown;
  } catch {
    throw new Error("Catalogue returned invalid product data.");
  }
}

function getModelContext(): ModelContextApi | undefined {
  const navigatorContext = (
    navigator as Navigator & { modelContext?: ModelContextApi }
  ).modelContext;
  const documentContext = (
    document as Document & { modelContext?: ModelContextApi }
  ).modelContext;

  return navigatorContext ?? documentContext;
}

export function WebMcpCatalogTools() {
  useEffect(() => {
    const modelContext = getModelContext();
    if (!modelContext || typeof modelContext.registerTool !== "function") return;

    const controller = new AbortController();
    const registrations = Promise.allSettled(
      publicCatalogTools.map((tool) =>
        modelContext.registerTool(
          {
            name: tool.name,
            title: tool.title,
            description: tool.description,
            inputSchema: tool.inputSchema,
            annotations: { readOnlyHint: true },
            execute: (input, { signal }) =>
              callCatalogTool(tool.name, input, signal),
          },
          { signal: controller.signal },
        ),
      ),
    );

    try {
      modelContext.waitForToolsUntil?.(registrations);
    } catch (error) {
      console.error("WebMCP tools could not be marked ready.", error);
    }

    void registrations.then((results) => {
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("A public catalogue WebMCP tool failed to register.", result.reason);
        }
      }
    });

    return () => controller.abort();
  }, []);

  return null;
}
