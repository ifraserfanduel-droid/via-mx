/** Pixel radius for grouping nearby pins. Smaller than a pin so icons stay separate until they sit closer. */
export const MAP_CLUSTER_RADIUS_PX = 30;

/** Google Maps zoom at which clusters always split into individual pins. */
export const GOOGLE_UNCLUSTER_ZOOM = 16;

export interface Clusterable {
  id: string;
  lat: number;
  lng: number;
}

export interface PinCluster<T extends Clusterable> {
  id: string;
  lat: number;
  lng: number;
  members: T[];
}

/**
 * Group items whose projected points fall inside `radius` (same units as `project`).
 * Ids in `stick` always render alone so the selected pin stays visible.
 */
export function clusterItems<T extends Clusterable>(
  items: readonly T[],
  project: (item: T) => { x: number; y: number } | null,
  radius: number,
  stick: ReadonlySet<string> = new Set(),
): PinCluster<T>[] {
  const pending = items.filter((item) => !stick.has(item.id));
  const stuck = items.filter((item) => stick.has(item.id));
  const used = new Set<string>();
  const clusters: PinCluster<T>[] = [];
  const radiusSq = radius * radius;
  for (const item of pending) {
    if (used.has(item.id)) continue;
    const origin = project(item);
    const members: T[] = [item];
    used.add(item.id);
    if (origin) {
      for (const other of pending) {
        if (used.has(other.id)) continue;
        const point = project(other);
        if (!point) continue;
        const dx = point.x - origin.x;
        const dy = point.y - origin.y;
        if (dx * dx + dy * dy <= radiusSq) {
          members.push(other);
          used.add(other.id);
        }
      }
    }
    const lat = members.reduce((sum, member) => sum + member.lat, 0) / members.length;
    const lng = members.reduce((sum, member) => sum + member.lng, 0) / members.length;
    clusters.push({
      id: members.map((member) => member.id).join(":"),
      lat,
      lng,
      members,
    });
  }
  for (const item of stuck) {
    clusters.push({ id: item.id, lat: item.lat, lng: item.lng, members: [item] });
  }
  return clusters;
}

export function fanOffset(index: number, count: number, distance = 30): { x: number; y: number } {
  if (count <= 1) return { x: 0, y: 0 };
  const angle = -Math.PI / 2 + (index / count) * Math.PI * 2;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
}
