import { publicCatalogTools } from "@/lib/agent-catalog-tools";
import { getSiteOrigin } from "@/lib/site-url";

export async function GET() {
  const origin = getSiteOrigin();

  return Response.json(
    {
      name: "Tulsimalas public catalogue",
      version: "1.0.0",
      description: "Read-only access to the public Tulsimalas product catalogue.",
      endpoint: new URL("/api/mcp", origin).toString(),
      protocolVersion: "2025-03-26",
      transport: "streamable-http",
      capabilities: {
        tools: publicCatalogTools.map(({ name, description }) => ({
          name,
          description,
        })),
      },
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
      },
    },
  );
}
