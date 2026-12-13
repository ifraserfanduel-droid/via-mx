import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { AI_GUIDE_URI, VIA_MX_AI_GUIDE_MD } from "@/lib/ai/guide";

export function registerViaMxResources(server: McpServer) {
  server.registerResource(
    "Via-MX AI Guide",
    AI_GUIDE_URI,
    {
      title: "Via-MX AI Guide",
      mimeType: "text/markdown",
      description: "The playbook for reading a taste profile, verifying places, and building a Via-MX map.",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.toString(),
          mimeType: "text/markdown",
          text: VIA_MX_AI_GUIDE_MD,
        },
      ],
    }),
  );
}
