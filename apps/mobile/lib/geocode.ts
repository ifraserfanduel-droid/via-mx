const KNOWN_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: "edinburgh", lat: 55.9533, lng: -3.1883 },
  { name: "london", lat: 51.5074, lng: -0.1278 },
  { name: "rome", lat: 41.9028, lng: 12.4964 },
  { name: "florence", lat: 43.7696, lng: 11.2558 },
  { name: "naples", lat: 40.8518, lng: 14.2681 },
  { name: "amalfi", lat: 40.634, lng: 14.6027 },
  { name: "venice", lat: 45.4408, lng: 12.3155 },
  { name: "paris", lat: 48.8566, lng: 2.3522 },
];

function knownCity(query: string): { lat: number; lng: number } | null {
  const text = query.toLowerCase();
  const match = KNOWN_CITIES.find(
    (city) => text === city.name || text.startsWith(`${city.name} `) || text.startsWith(`${city.name},`),
  );
  return match ? { lat: match.lat, lng: match.lng } : null;
}

async function geocodeWithNominatim(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");
    url.searchParams.set("q", query);
    const response = await fetch(url, {
      headers: { "User-Agent": "Via-MX-Mobile/1.0", Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { lat?: string; lon?: string }[];
    const hit = payload[0];
    if (!hit?.lat || !hit.lon) return null;
    return { lat: Number(hit.lat), lng: Number(hit.lon) };
  } catch {
    return null;
  }
}

export async function geocodeQuery(query: string): Promise<{ lat: number; lng: number } | null> {
  const text = query.trim();
  if (!text) return null;
  return (await geocodeWithNominatim(text)) ?? knownCity(text);
}