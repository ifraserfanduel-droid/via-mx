import type { Metadata } from "next";

import { ViaIcon } from "@/components/icons/icon";
import { PlacePin } from "@/components/map/place-pin";
import { ICONS, type IconGroup, type IconName } from "@/lib/icons/catalog";

export const metadata: Metadata = {
  title: "Talavera icons — Via-MX",
  description: "Contact sheet for the frameless Talavera icon set, in Coloured and Monochrome.",
};

const GROUPS: IconGroup[] = ["Food", "Drinks", "Places & Activities", "Stay & Practical", "Cuisine", "Interface"];

const SIZES = [16, 24, 48] as const;

export default function IconsPage() {
  const icons = ICONS;
  return (
    <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-lilac">Via-MX</p>
        <h1 className="mt-1 font-serif text-3xl text-ink">Talavera, frameless</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Painted glyphs with no tile frame. One SVG for Coloured and Monochrome. {icons.length} icons.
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
      <ul className="space-y-3">
        {items.map((icon) => (
          <li key={icon.id} className="flex items-center gap-3">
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
        <figure className="grid justify-items-center gap-1">
          <PlacePin slices={[{ key: "beach", weight: 8 }]} name="Beach" />
          <figcaption className="text-center text-[11px] text-ink">beach</figcaption>
        </figure>
      </div>
    </div>
  );
}
