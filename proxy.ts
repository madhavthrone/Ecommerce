import { NextResponse, type NextRequest } from "next/server";

function acceptsMarkdown(acceptHeader: string | null) {
  if (!acceptHeader) return false;

  return acceptHeader.split(",").some((mediaRange) => {
    const [mediaType, ...parameters] = mediaRange.split(";");
    if (mediaType.trim().toLowerCase() !== "text/markdown") return false;

    const quality = parameters
      .map((parameter) => parameter.trim())
      .find((parameter) => parameter.toLowerCase().startsWith("q="));

    return !quality || Number(quality.slice(2)) > 0;
  });
}

export function proxy(request: NextRequest) {
  if (!acceptsMarkdown(request.headers.get("accept"))) {
    return NextResponse.next();
  }

  const response = NextResponse.rewrite(new URL("/agent-home", request.url));
  response.headers.set("Vary", "Accept");
  return response;
}

export const config = {
  matcher: "/",
};
