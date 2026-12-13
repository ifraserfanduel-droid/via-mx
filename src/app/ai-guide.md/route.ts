import { VIA_MX_AI_GUIDE_MD } from "@/lib/ai/guide";

const headers = {
  "Content-Type": "text/markdown; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=300",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export function GET() {
  return new Response(VIA_MX_AI_GUIDE_MD, { headers });
}
