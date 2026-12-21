import { PALETTES } from "../theme/tokens";
import type { PaletteName } from "../theme/mode";

/** One rule in the Google Maps styling JSON (the same shape Cloud-based map styles import). */
export interface MapStyleRule {
  featureType?: string;
  elementType?: string;
  stylers: Array<Record<string, string | number | boolean>>;
}

/**
 * Colours that only the map needs. Land, labels and halos come from the palette's own tokens so the
 * map can never drift from the rest of the app; roads, water and parks are the extra hues.
 */
interface MapColours {
  road: string;
  roadEdge: string;
  highway: string;
  water: string;
  park: string;
  built: string;
}

const MAP_COLOURS: Record<PaletteName, MapColours> = {
  "lcd-sage": { road: "#B7C2AB", roadEdge: "#7F8D74", highway: "#C5CFB9", water: "#86957B", park: "#8FA182", built: "#A2AF95" },
  "lcd-backlit": { road: "#2F3D2A", roadEdge: "#3E5236", highway: "#3A4B34", water: "#141B12", park: "#27361F", built: "#243020" },
  "pixel-paper": { road: "#FFFDF5", roadEdge: "#D8D2BE", highway: "#FFF6D6", water: "#C9D6D0", park: "#D3DDB8", built: "#E2DCC7" },
};

function fill(featureType: string, elementType: string, color: string): MapStyleRule {
  return { featureType, elementType, stylers: [{ color }] };
}

/** Styling rules for one palette. Points of interest stay visible and tappable; only their colour changes. */
export function mapStyleForPalette(palette: PaletteName): MapStyleRule[] {
  const theme = PALETTES[palette];
  const colours = MAP_COLOURS[palette];
  return [
    { elementType: "geometry", stylers: [{ color: theme.map }] },
    { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
    { elementType: "labels.text.fill", stylers: [{ color: theme.muted }] },
    { elementType: "labels.text.stroke", stylers: [{ color: theme.map }] },
    fill("administrative", "geometry.stroke", colours.roadEdge),
    fill("landscape.man_made", "geometry", colours.built),
    fill("poi", "geometry", colours.built),
    fill("poi.park", "geometry", colours.park),
    fill("road", "geometry.fill", colours.road),
    fill("road", "geometry.stroke", colours.roadEdge),
    fill("road.highway", "geometry.fill", colours.highway),
    fill("road", "labels.text.fill", theme.text),
    fill("transit", "geometry", colours.built),
    fill("water", "geometry", colours.water),
    fill("water", "labels.text.fill", theme.muted),
  ];
}

/** The style as the JSON string the Google Cloud console and `customMapStyle` both accept. */
export function mapStyleJson(palette: PaletteName): string {
  return JSON.stringify(mapStyleForPalette(palette), null, 2);
}
