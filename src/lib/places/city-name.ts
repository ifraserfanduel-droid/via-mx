export type OsmAddress = Partial<Record<"city" | "town" | "village" | "county" | "ISO3166-2-lvl4", string>>;

const TOKYO = "JP-13";

/**
 * The everyday name of a city, matching what a phone calls it. OpenStreetMap uses council
 * names ("City of Edinburgh") and names districts in place of London and Tokyo.
 */
export function everydayCityName(address: OsmAddress | undefined): string | null {
  if (address?.["ISO3166-2-lvl4"] === TOKYO) return "Tokyo";
  const name = address?.city ?? address?.town ?? address?.village ?? address?.county;
  if (!name) return null;
  const plain = name.replace(/^(City of|Greater) /, "");
  return plain === "Westminster" ? "London" : plain;
}
