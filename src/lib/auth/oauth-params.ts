/** The connector's own address, however the client writes it. Used to refuse requests meant for another server. */
export function isViaMxResource(resource: string, origin: string): boolean {
  const trimmed = resource.replace(/\/+$/, "");
  return trimmed === origin || trimmed === `${origin}/api/mcp`;
}
