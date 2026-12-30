"use client";

import type { SearchGroup } from "@via-mx/shared/domain/searches";
import dynamic from "next/dynamic";

import { FallbackMap } from "@/components/map/fallback-map";
import { MapGoogleBoundary } from "@/components/map/map-google-boundary";
import type { PersonPin } from "@/lib/collab/model";
import type { MapFilters } from "@/lib/domain/filters";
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
  stopOrders = {},
  cameraKey,
  focus = null,
  countryCode = null,
  pois = [],
  onPickPlace,
  onPickPoint,
  draft = null,
  quietId = null,
  legendPlaces,
  searches,
  filters,
  onFiltersChange,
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
  stopOrders?: Record<string, { n: number; color: string }>;
  cameraKey: string;
  focus?: MapPlaceFocus | null;
  countryCode?: string | null;
  pois?: { id: string; name: string; lat: number; lng: number }[];
  onPickPlace?: (placeId: string) => void;
  onPickPoint?: (point: { lat: number; lng: number }) => void;
  draft?: { lat: number; lng: number } | null;
  quietId?: string | null;
  /** Unfiltered places, so the key stays available after a filter hides pins. */
  legendPlaces?: PlaceRecord[];
  searches?: readonly SearchGroup[];
  filters?: MapFilters;
  onFiltersChange?: (filters: MapFilters) => void;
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
        stopOrders={stopOrders}
        cameraKey={cameraKey}
        focus={focus}
        countryCode={countryCode}
        pois={pois}
        onPickPlace={onPickPlace}
        onPickPoint={onPickPoint}
        draft={draft}
        quietId={quietId}
        legendPlaces={legendPlaces}
        searches={searches}
        filters={filters}
        onFiltersChange={onFiltersChange}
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
      stopOrders={stopOrders}
      cameraKey={cameraKey}
      focus={focus}
      countryCode={countryCode}
      pois={pois}
      onPickPlace={onPickPlace}
      onPickPoint={onPickPoint}
      draft={draft}
      quietId={quietId}
      legendPlaces={legendPlaces}
      searches={searches}
      filters={filters}
      onFiltersChange={onFiltersChange}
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
        stopOrders={stopOrders}
        cameraKey={cameraKey}
        focus={focus}
        layout={layout}
        countryCode={countryCode}
        onPickPlace={onPickPlace}
        onPickPoint={onPickPoint}
        draft={draft}
        quietId={quietId}
        legendPlaces={legendPlaces}
        searches={searches}
        filters={filters}
        onFiltersChange={onFiltersChange}
      />
    </MapGoogleBoundary>
  );
}
