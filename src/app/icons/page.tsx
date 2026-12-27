import type { Metadata } from "next";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { ViaIcon } from "@/components/icons/icon";
import { PlacePin } from "@/components/map/place-pin";
import { ICONS, type IconGroup, type IconName } from "@/lib/icons/catalog";

export const metadata: Metadata = {
  title: "Talavera icons — Via-MX",
  description: "Contact sheet for the frameless Talavera icon set, beside the emoji each one redraws.",
};

const GROUPS: IconGroup[] = ["Food", "Drinks", "Places & Activities", "Stay & Practical", "Cuisine", "Occasion", "Interface"];

/** Sizes the map actually uses: legend 14px, a weight-2 slice of a 56px pin 16px, then 24 and 48. */
const SIZES = [14, 16, 24, 48] as const;

/**
 * The Noto emoji each icon is redrawn from. Flags come from Noto's waved region flags.
 * Route has no clean emoji; its glyph follows the motorway emoji's composition.
 */
const ICON_EMOJI = {
  restaurant: "🍽️",
  "fine-dining": "🛎️",
  steak: "🥩",
  vegan: "🌱",
  seafood: "🦞",
  pizza: "🍕",
  ramen: "🍜",
  tacos: "🌮",
  brunch: "🥞",
  bakery: "🥐",
  dessert: "🍰",
  "street-food": "🍢",
  "cocktail-bar": "🍸",
  "wine-bar": "🍷",
  pub: "🍺",
  coffee: "☕",
  mezcal: "🥃",
  rooftop: "🌇",
  nightlife: "🪩",
  beach: "🏖️",
  park: "🌳",
  viewpoint: "🔭",
  museum: "🏛️",
  shopping: "🛍️",
  spa: "♨️",
  activity: "🎯",
  "hidden-gem": "💎",
  book: "📚",
  boot: "🥾",
  hotel: "🛏️",
  transit: "🚃",
  mexican: "🇲🇽",
  italian: "🇮🇹",
  japanese: "🇯🇵",
  indian: "🇮🇳",
  thai: "🇹🇭",
  spanish: "🇪🇸",
  french: "🇫🇷",
  greek: "🇬🇷",
  korean: "🇰🇷",
  chinese: "🇨🇳",
  vietnamese: "🇻🇳",
  "middle-eastern": "🇱🇧",
  turkish: "🇹🇷",
  scottish: "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
  british: "🇬🇧",
  american: "🇺🇸",
  peruvian: "🇵🇪",
  portuguese: "🇵🇹",
  ai: "✨",
  plane: "✈️",
  home: "🏠",
  pin: "📍",
  check: "✔️",
  city: "🏙️",
  route: "🛣️",
  luggage: "🧳",
  family: "🧸",
  mountain: "🏔️",
  weekend: "☀️",
  wave: "🌊",
  neighborhood: "🏘️",
  map: "🗺️",
  calendar: "🗓️",
  rain: "🌧️",
  compass: "🧭",
  candle: "🕯️",
  search: "🔎",
  walk: "🚶",
  camera: "📷",
  note: "🎵",
  play: "▶️",
  bird: "🐦",
  chat: "💬",
  burger: "🍔",
  whisky: "🥃",
  landmark: "🏰",
  gallery: "🎨",
  theatre: "🎭",
  cinema: "🎬",
  "live-music": "🎸",
  church: "⛪",
  science: "🔬",
  festival: "🎪",
  swimming: "🥽",
  sports: "⚽",
  cycling: "🚲",
  boat: "⛵",
  garden: "🌷",
  sauna: "♨️",
  playground: "🛝",
  animals: "🦁",
  aquarium: "🐠",
  "theme-park": "🎡",
  arcade: "🕹️",
  workshop: "🏺",
  market: "🧺",
  "dog-friendly": "🐶",
  budget: "🏷️",
  sunset: "🌅",
} as const satisfies Record<IconName, string>;

const POOL: IconName[] = ["pin", "museum", "beach", "coffee"];

function companions(id: IconName): [IconName, IconName] {
  const picked = POOL.filter((item) => item !== id);
  return [picked[0], picked[1]];
}

export default function IconsPage() {
  const icons = ICONS;
  return (
    <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-8">
      <header>
        <ViaMxLogo variant="horizontal" markSize={28} />
        <h1 className="mt-1 font-serif text-3xl text-ink">Talavera, frameless</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Each glyph is a flat redraw of its Noto emoji, painted in the Talavera palette. {icons.length} icons.
          14px is the legend, 16px is a slice of a three-way pin.
        </p>
      </header>
      {GROUPS.map((group) => {
        const items = icons.filter((icon) => icon.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="space-y-4">
            <h2 className="font-serif text-xl text-ink">{group}</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              <Sheet mode="coloured" items={items} />
              <Sheet mode="mono" items={items} />
            </div>
          </section>
        );
      })}
      <section className="space-y-4" id="slice-pins">
        <h2 className="font-serif text-xl text-ink">Three-slice pins</h2>
        <p className="max-w-2xl text-sm leading-6 text-muted">
          Every icon as the narrow slice of a real pin, beside the emoji it redraws.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <SliceGrid mode="coloured" />
          <SliceGrid mode="mono" />
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="font-serif text-xl text-ink">Split pins</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <PinRow mode="coloured" />
          <PinRow mode="mono" />
        </div>
      </section>
    </main>
  );
}

function Sheet({ mode, items }: { mode: "coloured" | "mono"; items: readonly { id: IconName; label: string }[] }) {
  return (
    <div className="rounded-2xl bg-white p-4" data-icon-mode={mode} style={mode === "mono" ? { color: "#0C4A6E" } : undefined}>
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{mode === "coloured" ? "Coloured" : "Monochrome"}</p>
      <ul className="space-y-2">
        {items.map((icon) => (
          <li key={icon.id} className="flex items-center gap-2">
            <span className="grid w-8 shrink-0 place-items-center text-2xl leading-none" aria-hidden>
              {ICON_EMOJI[icon.id]}
            </span>
            <span className="w-28 shrink-0 text-sm">{icon.label}</span>
            {SIZES.map((size) => (
              <span key={size} className="grid w-12 place-items-center">
                <ViaIcon name={icon.id} size={size} title={`${icon.label}, ${size} pixels`} />
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SliceGrid({ mode }: { mode: "coloured" | "mono" }) {
  return (
    <div
      className="rounded-2xl p-4"
      data-icon-mode={mode}
      style={{ backgroundColor: "#e7eef2", backgroundImage: "linear-gradient(#d5e2ea 1px, transparent 1px), linear-gradient(90deg, #d5e2ea 1px, transparent 1px)", backgroundSize: "16px 16px" }}
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{mode === "coloured" ? "Coloured" : "Monochrome"}</p>
      <ul className="flex flex-wrap gap-3">
        {ICONS.map((icon) => {
          const [first, second] = companions(icon.id);
          return (
            <li key={icon.id} className="grid w-16 justify-items-center gap-1">
              <span className="text-lg leading-none" aria-hidden>
                {ICON_EMOJI[icon.id]}
              </span>
              <PlacePin
                slices={[
                  { key: icon.id, weight: 2 },
                  { key: first, weight: 3 },
                  { key: second, weight: 3 },
                ]}
                name={icon.label}
                size={56}
              />
              <span className="text-center text-[10px] leading-tight text-ink">{icon.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PinRow({ mode }: { mode: "coloured" | "mono" }) {
  return (
    <div
      className="rounded-2xl p-4"
      data-icon-mode={mode}
      style={{ backgroundColor: "#e7eef2", backgroundImage: "linear-gradient(#d5e2ea 1px, transparent 1px), linear-gradient(90deg, #d5e2ea 1px, transparent 1px)", backgroundSize: "16px 16px" }}
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{mode === "coloured" ? "Coloured" : "Monochrome"}</p>
      <div className="flex flex-wrap items-end gap-4">
        <figure className="grid justify-items-center gap-1">
          <PlacePin slices={[{ key: "tacos", weight: 8 }]} name="Tacos" />
          <figcaption className="text-center text-[11px] text-ink">tacos</figcaption>
        </figure>
        <figure className="grid justify-items-center gap-1">
          <PlacePin slices={[{ key: "seafood", weight: 6 }, { key: "cocktail-bar", weight: 2 }]} name="Hartwood" selected />
          <figcaption className="text-center text-[11px] text-ink">selected</figcaption>
        </figure>
        <figure className="grid justify-items-center gap-1">
          <PlacePin
            slices={[{ key: "seafood", weight: 5 }, { key: "vegan", weight: 3 }]}
            name="Visited table"
            visited
          />
          <figcaption className="text-center text-[11px] text-ink">visited</figcaption>
        </figure>
        <figure className="grid justify-items-center gap-1" id={mode === "coloured" ? "black-rabbit-pin" : undefined}>
          <PlacePin
            slices={[
              { key: "vegan", weight: 4 },
              { key: "bakery", weight: 4 },
            ]}
            name="Black Rabbit"
          />
          <figcaption className="text-center text-[11px] text-ink">Black Rabbit</figcaption>
        </figure>
        <figure className="grid justify-items-center gap-1">
          <PlacePin slices={[{ key: "beach", weight: 8 }]} name="Beach" />
          <figcaption className="text-center text-[11px] text-ink">beach</figcaption>
        </figure>
      </div>
    </div>
  );
}
