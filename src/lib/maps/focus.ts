export interface MapPlaceFocus {
  nonce: number;
  placeId: string;
  name: string;
  lat: number;
  lng: number;
}

export function focusFrame(place: { lat: number; lng: number }) {
  const halfLat = 0.0022;
  const halfLng = 0.0036;
  const shiftSouth = 0.0009;
  return {
    north: place.lat + halfLat - shiftSouth,
    south: place.lat - halfLat - shiftSouth,
    east: place.lng + halfLng,
    west: place.lng - halfLng,
  };
}
