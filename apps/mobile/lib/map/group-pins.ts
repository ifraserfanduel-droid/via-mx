type Pin = { id: string; lat: number; lng: number };
type Region = { latitudeDelta: number; longitudeDelta: number };
type Size = { width: number; height: number };
export type PinGroup<T extends Pin> = { id: string; lat: number; lng: number; members: T[] };

/** Pins are 44 wide, so they join once they would cover most of each other. */
export const GROUP_RADIUS = 34;
const FAN_RADIUS = 52;
const FAN_SPACING = 48;
/** At this zoom, pins that still touch are at the same address and are fanned out instead. */
const CLOSEST_DELTA = 0.0012;

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

function grouped<T extends Pin>(members: T[]): PinGroup<T> {
  return {
    id: members.map((member) => member.id).sort().join(":"),
    lat: average(members.map((member) => member.lat)),
    lng: average(members.map((member) => member.lng)),
    members,
  };
}

/** Joins the closest pins first, until no two groups on screen overlap. Ids in `alone` never join. */
export function groupPins<T extends Pin>(pins: readonly T[], region: Region, size: Size, alone: ReadonlySet<string>): PinGroup<T>[] {
  const perLat = size.height / region.latitudeDelta;
  const perLng = size.width / region.longitudeDelta;
  const fixed = pins.filter((pin) => alone.has(pin.id)).map((pin) => grouped([pin]));
  const groups = pins.filter((pin) => !alone.has(pin.id)).map((pin) => grouped([pin]));
  for (;;) {
    let best: { a: number; b: number; distance: number } | null = null;
    for (let a = 0; a < groups.length; a += 1) {
      for (let b = a + 1; b < groups.length; b += 1) {
        const distance = Math.hypot((groups[a]!.lat - groups[b]!.lat) * perLat, (groups[a]!.lng - groups[b]!.lng) * perLng);
        if (distance <= GROUP_RADIUS && (!best || distance < best.distance)) best = { a, b, distance };
      }
    }
    if (!best) return [...groups, ...fixed];
    const joined = grouped([...groups[best.a]!.members, ...groups[best.b]!.members]);
    groups.splice(best.b, 1);
    groups.splice(best.a, 1, joined);
  }
}

/** The view that separates a group, or null when its pins are too close for zooming to help. */
export function regionToSplit(members: readonly Pin[], region: Region): (Region & { latitude: number; longitude: number }) | null {
  const lats = members.map((member) => member.lat);
  const lngs = members.map((member) => member.lng);
  const latSpan = Math.max(...lats) - Math.min(...lats);
  const lngSpan = Math.max(...lngs) - Math.min(...lngs);
  const shape = region.longitudeDelta / region.latitudeDelta;
  const wanted = Math.max(latSpan * 2, (lngSpan * 2) / shape);
  if (wanted < CLOSEST_DELTA || region.latitudeDelta <= CLOSEST_DELTA) return null;
  const latitudeDelta = Math.min(wanted, region.latitudeDelta / 2);
  return {
    latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
    longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2,
    latitudeDelta,
    longitudeDelta: latitudeDelta * shape,
  };
}

/** Where a fanned-out pin sits: a ring wide enough on screen for every pin at any zoom. */
export function fanPosition(centre: { lat: number; lng: number }, index: number, count: number, region: Region, size: Size) {
  const radius = Math.max(FAN_RADIUS, (count * FAN_SPACING) / (2 * Math.PI));
  const angle = -Math.PI / 2 + (index / count) * Math.PI * 2;
  return {
    latitude: centre.lat - Math.sin(angle) * radius * (region.latitudeDelta / size.height),
    longitude: centre.lng + Math.cos(angle) * radius * (region.longitudeDelta / size.width),
  };
}
