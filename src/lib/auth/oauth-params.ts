/** The connector's own address, however the client writes it. Used to refuse requests meant for another server. */
export function isViaMxResource(resource: string, origin: string): boolean {
  // Exact matches only: this value is attacker-supplied, so it is never pattern-matched.
  return [origin, `${origin}/`, `${origin}/api/mcp`, `${origin}/api/mcp/`].includes(resource);
}
