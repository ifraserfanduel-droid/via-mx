import type { ResolvedSlice } from "@/lib/places/locale";

const SLICE_COLOR: Record<string, string> = {
  restaurant: "#E07A3D",
  "fine-dining": "#C4A265",
  steak: "#8C3A3A",
  vegan: "#3D8B5F",
  seafood: "#2A6F8F",
  pizza: "#D3542A",
  ramen: "#C47B2B",
  tacos: "#E0A106",
  brunch: "#D4A017",
  bakery: "#C48A4A",
  dessert: "#D47BA0",
  "street-food": "#E07A3D",
  "cocktail-bar": "#E54877",
  "wine-bar": "#7B2D4A",
  pub: "#E0A020",
  coffee: "#6F4E37",
  rooftop: "#D9783A",
  nightlife: "#6B4C9A",
  beach: "#3AA0C9",
  park: "#4F8F55",
  viewpoint: "#E09040",
  museum: "#6E7E90",
  shopping: "#C45B8A",
  spa: "#7A9E8A",
  activity: "#3D7EA6",
  "hidden-gem": "#6B5BD2",
  hotel: "#3E6B8A",
  transit: "#4A6780",
  mexican: "#1F8A4C",
  italian: "#3A8F4A",
  japanese: "#C44536",
  indian: "#E07A2F",
  thai: "#C73E6A",
  spanish: "#C45A2A",
  french: "#3A5F8A",
  greek: "#2F6F8F",
  korean: "#C44536",
  chinese: "#C44536",
  vietnamese: "#C44536",
  "middle-eastern": "#C47B2B",
  turkish: "#C44536",
  scottish: "#2F5F9A",
  british: "#2F4F8A",
  american: "#3A5F8A",
  peruvian: "#C44536",
  portuguese: "#2F6F4A",
};

const cache = new Map<string, { svg: string; url: string }>();

export function sliceColor(key: string): string {
  return SLICE_COLOR[key] ?? "#64748b";
}

export function pinArt(slices: ResolvedSlice[]): { svg: string; url: string } | null {
  if (slices.length < 2) return null;
  const key = slices.map((slice) => `${slice.key}:${slice.weight}:${slice.emoji}`).join("|");
  const cached = cache.get(key);
  if (cached) return cached;
  const svg = pieSvg(slices);
  const art = { svg, url: `data:image/svg+xml,${encodeURIComponent(svg)}` };
  cache.set(key, art);
  return art;
}

function pieSvg(slices: ResolvedSlice[]): string {
  const size = 44;
  const cx = 22;
  const cy = 22;
  const radius = 18;
  let angle = -Math.PI / 2;
  const total = slices.reduce((sum, slice) => sum + slice.weight, 0) || 1;
  const paths: string[] = [];
  const labels: string[] = [];
  for (const slice of slices) {
    const sweep = (slice.weight / total) * Math.PI * 2;
    const end = angle + sweep;
    paths.push(`<path d="${wedge(cx, cy, radius, angle, end)}" fill="${sliceColor(slice.key)}"/>`);
    if (slice.weight >= 2) {
      const mid = angle + sweep / 2;
      const distance = radius * 0.58;
      const x = cx + Math.cos(mid) * distance;
      const y = cy + Math.sin(mid) * distance;
      labels.push(
        `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-family="&quot;Segoe UI Emoji&quot;,&quot;Noto Color Emoji&quot;,&quot;Apple Color Emoji&quot;,sans-serif">${escapeXml(slice.emoji)}</text>`,
      );
    }
    angle = end;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="#fff"/>
  ${paths.join("")}
  <circle cx="${cx}" cy="${cy}" r="${radius - 0.6}" fill="none" stroke="#fff" stroke-width="3"/>
  ${labels.join("")}
</svg>`;
}

function wedge(cx: number, cy: number, radius: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  const x0 = cx + Math.cos(start) * radius;
  const y0 = cy + Math.sin(start) * radius;
  const x1 = cx + Math.cos(end) * radius;
  const y1 = cy + Math.sin(end) * radius;
  return `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
