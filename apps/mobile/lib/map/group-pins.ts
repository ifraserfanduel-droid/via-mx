type Pin = { id: string; lat: number; lng: number };
type Region = { latitudeDelta: number; longitudeDelta: number };
type Size = { width: number; height: number };
export type PinGroup<T extends Pin> = { id: string; lat: number; lng: number; members: T[] };

/** Pins are 44 wide, so they join once they would cover most of each other. */
export const GROUP_RADIUS = 40;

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
