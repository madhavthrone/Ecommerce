import { z } from "zod";
import {
  executePublicCatalogTool,
  publicCatalogTools,
} from "@/lib/agent-catalog-tools";
import {
  consumeRateLimit,
  getClientIp,
} from "@/lib/rate-limit";
import { getSiteOrigin } from "@/lib/site-url";

const jsonRpcRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1).max(100),
  params: z.record(z.string(), z.unknown()).optional(),
});

const toolCallParamsSchema = z.object({
  name: z.string().min(1).max(100),
  arguments: z.record(z.string(), z.unknown()).default({}),
});

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  status = 200,
) {
  return Response.json(
    { jsonrpc: "2.0", id, error: { code, message } },
    {
      status,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    },
  );
}

function jsonRpcResult(id: string | number | null, result: unknown) {
  return Response.json(
    { jsonrpc: "2.0", id, result },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function POST(request: Request) {
  const rate = consumeRateLimit(
    `public-mcp:${getClientIp(request.headers)}`,
    120,
    60_000,
  );
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many requests. Please wait before trying again." },
      {
        status: 429,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonRpcError(null, -32700, "Invalid JSON request.", 400);
  }

  const parsed = jsonRpcRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonRpcError(null, -32600, "Invalid JSON-RPC request.", 400);
  }

  const { id, method, params } = parsed.data;
  if (id === undefined) {
    if (method.startsWith("notifications/")) {
      return new Response(null, {
        status: 202,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    }
    return jsonRpcError(null, -32600, "Request id is required.", 400);
  }

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "tulsimalas-public-catalogue", version: "1.0.0" },
      instructions:
        "These tools only read the public catalogue. They cannot place orders or access account data.",
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: publicCatalogTools });
  }

  if (method === "tools/call") {
    const call = toolCallParamsSchema.safeParse(params);
    if (!call.success) {
      return jsonRpcError(id, -32602, "Invalid tool call arguments.");
    }

    try {
      const result = await executePublicCatalogTool(
        call.data.name,
        call.data.arguments,
        getSiteOrigin(),
      );
      return jsonRpcResult(id, {
        content: [{ type: "text", text: JSON.stringify(result) }],
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Catalogue tool failed.";
      return jsonRpcResult(id, {
        content: [{ type: "text", text: message }],
        isError: true,
      });
    }
  }

  return jsonRpcError(id, -32601, "Method not found.");
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, accept",
      "Access-Control-Max-Age": "86400",
    },
  });
}
