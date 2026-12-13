import { NextResponse } from "next/server";

export const oauthCorsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store",
};

export function oauthJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: oauthCorsHeaders });
}

export function oauthOptions() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders });
}
