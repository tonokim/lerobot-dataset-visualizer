import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOST = "huggingface.co";

const RESPONSE_HEADER_WHITELIST = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "cache-control",
  "content-encoding",
];

const REQUEST_HEADER_WHITELIST = [
  "range",
  "if-none-match",
  "if-modified-since",
  "if-range",
];

function buildUpstreamHeaders(req: NextRequest): Headers {
  const headers = new Headers();
  for (const name of REQUEST_HEADER_WHITELIST) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }

  const hfToken = process.env.HF_TOKEN;
  if (hfToken) {
    headers.set("authorization", `Bearer ${hfToken}`);
  }

  headers.set("accept", "*/*");
  return headers;
}

function buildResponseHeaders(upstream: Response): Headers {
  const headers = new Headers();
  for (const name of RESPONSE_HEADER_WHITELIST) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  headers.set("access-control-allow-origin", "*");
  headers.set(
    "access-control-expose-headers",
    "Accept-Ranges, Content-Range, Content-Length, Content-Type, ETag, Last-Modified, Cache-Control",
  );
  return headers;
}

function parseTargetUrl(req: NextRequest): URL | null {
  const { searchParams } = new URL(req.url);
  const target = searchParams.get("url");
  if (!target) return null;

  try {
    const url = new URL(target);
    if (url.protocol !== "https:" || url.hostname !== ALLOWED_HOST) {
      return null;
    }
    if (!url.pathname.startsWith("/datasets/")) return null;
    return url;
  } catch {
    return null;
  }
}

async function handleProxy(req: NextRequest): Promise<NextResponse> {
  const targetUrl = parseTargetUrl(req);
  if (!targetUrl) {
    return NextResponse.json(
      { error: "Invalid or missing url param." },
      { status: 400 },
    );
  }

  const upstream = await fetch(targetUrl.toString(), {
    method: req.method,
    headers: buildUpstreamHeaders(req),
    redirect: "follow",
  });

  const headers = buildResponseHeaders(upstream);
  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return handleProxy(req);
}

export async function HEAD(req: NextRequest) {
  return handleProxy(req);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,HEAD,OPTIONS",
      "access-control-allow-headers": "range,if-none-match,if-modified-since,if-range",
      "access-control-max-age": "86400",
    },
  });
}
