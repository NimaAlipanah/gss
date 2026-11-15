import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function target(req: NextRequest, path: string[]) {
  const base = process.env.API_INTERNAL_URL || "http://127.0.0.1:4031";
  const url = new URL(req.url);
  return `${base}/api/${path.map(encodeURIComponent).join("/")}${url.search}`;
}

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const headers = new Headers(req.headers);
  headers.delete("host");
  if (!headers.get("x-forwarded-for")) {
    headers.set("x-forwarded-for", req.headers.get("x-real-ip") || "127.0.0.1");
  }
  const init: RequestInit = { method: req.method, headers, redirect: "manual" };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = Buffer.from(await req.arrayBuffer());
  }
  const res = await fetch(target(req, path), init);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
