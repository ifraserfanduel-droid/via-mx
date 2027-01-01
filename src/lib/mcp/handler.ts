import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { wwwAuthenticate } from "@/lib/auth/oauth";
import { actorFromBearer } from "@/lib/auth/context";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { VIA_MX_INSTRUCTIONS } from "@/lib/mcp/instructions";
import { registerViaMxPrompts } from "@/lib/mcp/prompts";
import { registerViaMxResources } from "@/lib/mcp/resources";
import { registerViaMxTools } from "@/lib/mcp/tools";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, mcp-session-id, mcp-protocol-version, last-event-id, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "mcp-session-id, mcp-protocol-version, WWW-Authenticate",
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function jsonError(status: number, message: string): Response {
  return withCors(
    Response.json(
      { jsonrpc: "2.0", error: { code: status === 401 ? -32001 : -32000, message }, id: null },
      { status, headers: status === 401 ? { "WWW-Authenticate": wwwAuthenticate() } : undefined },
    ),
  );
}

async function asksForToolList(request: Request): Promise<boolean> {
  if (request.method !== "POST") return false;
  const body: unknown = await request.clone().json().catch(() => null);
  return (Array.isArray(body) ? body : [body]).some((message) => message?.method === "tools/list");
}

export async function handleMcp(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header.trim());
  if (!match) return jsonError(401, "Sign in with Via-MX, or send a Bearer token.");
  if (isSupabaseConfigured() && !isServiceRoleConfigured()) {
    return jsonError(503, "SUPABASE_SERVICE_ROLE_KEY is required before MCP can verify access.");
  }
  const actor = await actorFromBearer(match[1]);
  if (!actor) return jsonError(401, "Invalid or revoked access token.");

  const server = new McpServer({ name: "via-mx", version: "0.1.0" }, { instructions: VIA_MX_INSTRUCTIONS });
  const { retired, needsLinks } = registerViaMxTools(server, actor);
  if (await asksForToolList(request)) {
    for (const tool of retired) tool.disable();
    if (!(await actor.repo.canLinkPlaces())) needsLinks.disable();
  }
  registerViaMxPrompts(server);
  registerViaMxResources(server);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    const body = await response.arrayBuffer();
    return withCors(new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers }));
  } catch (error) {
    console.error("MCP request failed", error);
    return jsonError(500, "MCP request failed.");
  } finally {
    await server.close().catch(() => undefined);
  }
}
