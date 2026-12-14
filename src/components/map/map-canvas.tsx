"use client";

import dynamic from "next/dynamic";

import { FallbackMap } from "@/components/map/fallback-map";
import { MapGoogleBoundary } from "@/components/map/map-google-boundary";
import type { PersonPin } from "@/lib/collab/model";
import type { MapRoute } from "@/lib/trips/route";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";
import type { MapPlaceFocus } from "@/lib/maps/focus";

const GoogleAtlas = dynamic(() => import("@/components/map/google-atlas").then((mod) => mod.GoogleAtlas), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-paper-2" />,
});

export function MapCanvas({
  apiKey,
  mapId,
  places,
  lists,
  selectedId,
  onSelect,
  center,
  placeQuery,
  people = [],
  selectedPersonId = null,
  onSelectPerson,
  layout = "app",
  route = null,
  cameraKey,
  focus = null,
  countryCode = null,
}: {
  apiKey: string | null;
  mapId: string;
  places: PlaceRecord[];
  lists: ListRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  center: { lat: number; lng: number };
  placeQuery?: string | null;
  people?: PersonPin[];
  selectedPersonId?: string | null;
  onSelectPerson?: (userId: string) => void;
  layout?: "app" | "public";
  route?: MapRoute | null;
  cameraKey: string;
  focus?: MapPlaceFocus | null;
  countryCode?: string | null;
}) {
  if (!apiKey) {
    return (
      <FallbackMap
        places={places}
        lists={lists}
        selectedId={selectedId}
        onSelect={onSelect}
        center={center}
        people={people}
        selectedPersonId={selectedPersonId}
        onSelectPerson={onSelectPerson}
        layout={layout}
        route={route}
        cameraKey={cameraKey}
        focus={focus}
        countryCode={countryCode}
      />
    );
  }
  const fallback = (
    <FallbackMap
      places={places}
      lists={lists}
      selectedId={selectedId}
      onSelect={onSelect}
      center={center}
      people={people}
      selectedPersonId={selectedPersonId}
      onSelectPerson={onSelectPerson}
      layout={layout}
      route={route}
      cameraKey={cameraKey}
      focus={focus}
      countryCode={countryCode}
    />
  );

  return (
    <MapGoogleBoundary fallback={fallback}>
      <GoogleAtlas
        apiKey={apiKey}
        mapId={mapId}
        places={places}
        lists={lists}
        selectedId={selectedId}
        onSelect={onSelect}
        center={center}
        placeQuery={placeQuery}
        people={people}
        selectedPersonId={selectedPersonId}
        onSelectPerson={onSelectPerson}
        route={route}
        cameraKey={cameraKey}
        focus={focus}
        layout={layout}
        countryCode={countryCode}
      />
    </MapGoogleBoundary>
  );
}
