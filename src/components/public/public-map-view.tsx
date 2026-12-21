"use client";

import { useState } from "react";

import { PlaceCard } from "@/components/atlas/place-card";
import { MapCanvas } from "@/components/map/map-canvas";
import { Wordmark } from "@/components/ui";
import { emptyFilters, visiblePlaces, type MapFilters } from "@/lib/domain/filters";
import type { ListRecord, PlaceRecord, PublicAtlas } from "@/lib/domain/types";
import type { MapPlaceFocus } from "@/lib/maps/focus";
import { StoredIcon } from "@/components/icons/icon";
import { SliceIcons } from "@/components/icons/slice-icons";
import { mapEmojiContext } from "@/lib/places/locale";
import { placePinView } from "@/lib/places/pin-view";

export function PublicMapView({
  atlas,
  mapsKey,
  googleMapId,
}: {
  atlas: PublicAtlas;
  mapsKey: string | null;
  googleMapId: string;
}) {
  const [filters, setFilters] = useState<MapFilters>(emptyFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapPlaceFocus | null>(null);
  const [dayId, setDayId] = useState(atlas.days[0]?.id ?? "");
  const shown = visiblePlaces(atlas, filters);
  const selected = atlas.places.find((place) => place.id === selectedId);
  const list = atlas.lists.find((item) => item.id === selected?.listId);
  const activeDay = atlas.days.find((day) => day.id === dayId) ?? atlas.days[0];
  const stops = activeDay
    ? atlas.stops.filter((stop) => stop.dayId === activeDay.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <aside className="flex max-h-[46dvh] min-h-0 w-full flex-col border-b border-line bg-card lg:max-h-none lg:w-[420px] lg:border-b-0 lg:border-r">
        <header className="space-y-2 border-b border-line px-4 py-4">
          <Wordmark />
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">
            Shared {atlas.map.kind === "trip" ? "trip" : "city guide"}
            {atlas.map.shareScope === "visited" ? " · visited places" : ""}
          </p>
          <h1 className="font-serif text-3xl tracking-tight">{atlas.map.title}</h1>
          {atlas.map.description ? <p className="text-sm leading-6 text-muted">{atlas.map.description}</p> : null}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {selected ? (
            <PlaceCard
              place={selected}
              list={list}
              map={atlas.map}
              readOnly
              publicMap
              sources={atlas.sources}
              placeNotes={atlas.notes}
              noteLinks={atlas.noteLinks}
              onBack={() => setSelectedId(null)}
              onShowOnMap={() =>
                setFocus({
                  nonce: Date.now(),
                  placeId: selected.id,
                  name: selected.name,
                  lat: selected.lat,
                  lng: selected.lng,
                })
              }
            />
          ) : (
            <div className="space-y-4 p-4">
              {atlas.lists.map((item) => (
                <section key={item.id}>
                  <h2 className="flex items-center gap-2 font-medium">
                    <StoredIcon value={item.emoji} size={18} />
                    {item.name}
                  </h2>
                  <ul>
                    {atlas.places
                      .filter((place) => place.listId === item.id)
                      .map((place) => (
                        <li key={place.id}>
                          <button type="button" className="w-full rounded-xl px-2 py-2 text-left hover:bg-paper" onClick={() => setSelectedId(place.id)}>
                            <span className="flex items-center gap-1 text-sm font-medium">{rowEmoji(place, item, atlas.map)} {place.name}</span>
                            <span className="text-xs text-muted">{place.visited ? "Visited" : "Saved"}</span>
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
              {atlas.map.kind === "trip" && atlas.days.length > 0 ? (
                <section className="space-y-2">
                  <h2 className="font-serif text-xl">Itinerary</h2>
                  <div className="flex gap-2 overflow-x-auto">
                    {atlas.days.map((day) => (
                      <button key={day.id} type="button" className={`h-10 shrink-0 rounded-full px-3 text-sm ${day.id === activeDay?.id ? "bg-accent text-accent-ink" : "bg-paper-2"}`} onClick={() => setDayId(day.id)}>
                        Day {day.dayNumber}
                      </button>
                    ))}
                  </div>
                  <ol className="space-y-2">
                    {stops.map((stop) => {
                      const place = atlas.places.find((item) => item.id === stop.placeId);
                      if (!place) return null;
                      return (
                        <li key={stop.id}>
                          <button type="button" className="w-full rounded-2xl border border-line px-3 py-2 text-left" onClick={() => setSelectedId(place.id)}>
                            <span className="block text-xs text-muted">{stop.timeLabel ?? "Stop"}</span>
                            {place.name}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ) : null}
            </div>
          )}
        </div>
      </aside>
      <div className="relative min-h-0 flex-1">
        <MapCanvas
          apiKey={mapsKey}
          mapId={googleMapId}
          places={shown}
          legendPlaces={atlas.places}
          filters={filters}
          onFiltersChange={setFilters}
          lists={atlas.lists}
          selectedId={selectedId}
          onSelect={setSelectedId}
          center={{ lat: atlas.map.centerLat, lng: atlas.map.centerLng }}
          placeQuery={atlas.map.destination || atlas.map.title}
          layout="public"
          cameraKey={atlas.map.id}
          focus={focus}
          countryCode={mapEmojiContext(atlas.map).countryCode}
        />
        <div className="absolute left-3 right-3 top-3 z-20 flex flex-nowrap gap-2 overflow-x-auto">
          <button type="button" className="h-10 shrink-0 rounded-full bg-card px-3 text-sm shadow-sm" onClick={() => setFilters(emptyFilters)}>
            All
          </button>
          {atlas.lists.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`h-10 shrink-0 rounded-full px-3 text-sm shadow-sm ${filters.listId === item.id ? "bg-accent text-accent-ink" : "bg-card"}`}
              onClick={() => setFilters((current) => ({ ...current, listId: current.listId === item.id ? null : item.id }))}
            >
              <StoredIcon value={item.emoji} size={16} /> {item.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function rowEmoji(
  place: PlaceRecord,
  list: ListRecord,
  map: { countryCode?: string | null; centerLat: number; centerLng: number },
) {
  const view = placePinView(place, list, mapEmojiContext(map));
  return <SliceIcons slices={view.slices} size={16} />;
}
