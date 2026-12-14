"use client";

import { useEffect, useState } from "react";

import { placePhotoMediaPath } from "@/lib/google/photo-refs";
import type { PlacePhotoRef, PlaceRecord } from "@/lib/domain/types";

export function PlacePhotos({ place }: { place: PlaceRecord }) {
  const [placeId, setPlaceId] = useState(place.id);
  const [fetched, setFetched] = useState<PlacePhotoRef[] | null>(null);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  if (place.id !== placeId) {
    setPlaceId(place.id);
    setFetched(null);
    setHidden({});
  }
  const photos = Array.isArray(place.photoRefs) ? place.photoRefs : fetched;

  useEffect(() => {
    if (Array.isArray(place.photoRefs)) return;
    let cancel = false;
    void fetch(`/api/places/${place.id}/photos`)
      .then(async (response) => {
        if (!response.ok) return [];
        const payload = (await response.json()) as { photos?: PlacePhotoRef[] };
        return Array.isArray(payload.photos) ? payload.photos.slice(0, 2) : [];
      })
      .then((next) => {
        if (!cancel) setFetched(next);
      })
      .catch(() => {
        if (!cancel) setFetched([]);
      });
    return () => {
      cancel = true;
    };
  }, [place.id, place.photoRefs]);

  const shown = (photos ?? []).filter((photo) => !hidden[photo.name]).slice(0, 2);
  if (shown.length === 0) return null;

  return (
    <div className={shown.length === 1 ? "grid grid-cols-1" : "grid grid-cols-2 gap-2"} data-place-photos>
      {shown.map((photo) => (
        <figure key={photo.name} className="min-w-0">
          <img
            src={placePhotoMediaPath(photo.name)}
            alt=""
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full rounded-2xl object-cover"
            onError={() => setHidden((current) => ({ ...current, [photo.name]: true }))}
          />
          {photo.attributions.length > 0 ? (
            <figcaption className="mt-1 text-[11px] leading-4 text-muted">
              {photo.attributions.map((author, index) => (
                <span key={`${author.displayName}-${index}`}>
                  {index > 0 ? ", " : "Photo: "}
                  {author.uri ? (
                    <a className="underline-offset-2 hover:underline" href={author.uri} target="_blank" rel="noreferrer">
                      {author.displayName}
                    </a>
                  ) : (
                    author.displayName
                  )}
                </span>
              ))}
            </figcaption>
          ) : null}
        </figure>
      ))}
    </div>
  );
}
