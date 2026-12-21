import type { PaletteName } from "../theme/mode";

/** One rule in the Google Maps styling JSON (the same shape Cloud-based map styles import). */
export interface MapStyleRule {
  featureType?: string;
  elementType?: string;
  stylers: Array<Record<string, string | number | boolean>>;
}

/**
 * Map colours for one palette. They are stronger than the app's own surfaces on purpose: land, roads,
 * water and parks have to stay distinct from each other or the map washes out into one tone.
 */
interface MapColours {
  land: string;
  built: string;
  road: string;
  roadEdge: string;
  highway: string;
  highwayEdge: string;
  water: string;
  park: string;
  label: string;
  /** Outline behind labels, so they read over any of the colours above. */
  halo: string;
}

export const MAP_COLOURS: Record<PaletteName, MapColours> = {
  "lcd-sage": {
    land: "#DCE3D0",
    built: "#CAD3BB",
    road: "#FFFFFF",
    roadEdge: "#8A987C",
    highway: "#FFE08A",
    highwayEdge: "#94762A",
    water: "#79AEBB",
    park: "#A0C988",
    label: "#161D12",
    halo: "#F4F8EC",
  },
  "lcd-backlit": {
    land: "#1A2316",
    built: "#28351F",
    road: "#647A55",
    roadEdge: "#0B0F09",
    highway: "#B8943A",
    highwayEdge: "#0B0F09",
    water: "#17495A",
    park: "#26562C",
    label: "#F1F8E2",
    halo: "#0B0F09",
  },
  "pixel-paper": {
    land: "#F4EFE0",
    built: "#E5DCC3",
    road: "#FFFFFF",
    roadEdge: "#B0A585",
    highway: "#F9CB78",
    highwayEdge: "#A8742A",
    water: "#86C0D6",
    park: "#AFD494",
    label: "#1E241B",
    halo: "#FFFDF5",
  },
};

function fill(featureType: string, elementType: string, color: string): MapStyleRule {
  return { featureType, elementType, stylers: [{ color }] };
}

/** Styling rules for one palette. Places keep their icons and stay tappable; only map colours change. */
export function mapStyleForPalette(palette: PaletteName): MapStyleRule[] {
  const c = MAP_COLOURS[palette];
  return [
    { elementType: "geometry", stylers: [{ color: c.land }] },
    { elementType: "labels.text.fill", stylers: [{ color: c.label }] },
    { elementType: "labels.text.stroke", stylers: [{ color: c.halo }] },
    fill("administrative", "geometry.stroke", c.roadEdge),
    fill("landscape.man_made", "geometry.fill", c.built),
    fill("poi", "geometry", c.built),
    fill("landscape.natural.landcover", "geometry", c.park),
    fill("poi.park", "geometry", c.park),
    fill("road", "geometry.fill", c.road),
    fill("road", "geometry.stroke", c.roadEdge),
    fill("road.highway", "geometry.fill", c.highway),
    fill("road.highway", "geometry.stroke", c.highwayEdge),
    fill("transit.line", "geometry", c.roadEdge),
    fill("water", "geometry", c.water),
  ];
}

/** The style as the JSON string the Google Cloud console and `customMapStyle` both accept. */
export function mapStyleJson(palette: PaletteName): string {
  return JSON.stringify(mapStyleForPalette(palette), null, 2);
}
