import { listConnectedAppsAction } from "@/lib/actions/oauth-apps";

export async function GET() {
  const result = await listConnectedAppsAction();
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 401 });
  }
  return Response.json({
    connections: result.data.map((app) => ({
      id: app.id,
      clientName: app.clientName,
      scope: app.scope,
      createdAt: app.createdAt,
      lastUsedAt: app.lastUsedAt,
    })),
  });
}
