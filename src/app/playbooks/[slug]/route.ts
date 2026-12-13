import { connection } from "next/server";

import { renderPlaybook } from "@/lib/ai/playbooks";
import { toPriceLevel } from "@/lib/places/taxonomy";

const headers = {
  "Content-Type": "text/markdown; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=300",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await context.params;
  const url = new URL(request.url);
  const filters = (url.searchParams.get("filters") ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  const markdown = renderPlaybook(slug, {
    cuisine: url.searchParams.get("cuisine") ?? undefined,
    filters,
    priceLevel: toPriceLevel(url.searchParams.get("price_level")),
    mapName: url.searchParams.get("map_name") ?? undefined,
  });
  if (!markdown) return new Response("Unknown playbook.\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(markdown, { headers });
}
