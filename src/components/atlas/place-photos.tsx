"use client";

import { useEffect, useRef, useState } from "react";

import { placePhotoMediaPath } from "@/lib/google/photo-refs";
import type { PlacePhotoRef, PlaceRecord } from "@/lib/domain/types";

export function PlacePhotos({ place }: { place: PlaceRecord }) {
  const [placeId, setPlaceId] = useState(place.id);
  const [fetched, setFetched] = useState<PlacePhotoRef[] | null>(null);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const strip = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  if (place.id !== placeId) {
    setPlaceId(place.id);
    setFetched(null);
    setHidden({});
    setOpen(null);
  }
  const photos = Array.isArray(place.photoRefs) ? place.photoRefs : fetched;

  useEffect(() => {
    if (Array.isArray(place.photoRefs)) return;
    let cancel = false;
    void fetch(`/api/places/${place.id}/photos`)
      .then(async (response) => {
        if (!response.ok) return [];
        const payload = (await response.json()) as { photos?: PlacePhotoRef[] };
        return Array.isArray(payload.photos) ? payload.photos.slice(0, 5) : [];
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

  const shown = (photos ?? []).filter((photo) => !hidden[photo.name]).slice(0, 5);
  if (shown.length === 0) return null;

  function scrollStrip(direction: 1 | -1) {
    const node = strip.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.9, behavior: "smooth" });
  }

  return (
    <div data-place-photos>
      <div ref={strip} className="flex snap-x snap-mandatory gap-2 overflow-x-auto">
        {shown.map((photo, index) => (
          <figure key={photo.name} className={`shrink-0 snap-start ${shown.length > 1 ? "w-[90%]" : "w-full"}`}>
            <button
              type="button"
              className="block w-full"
              onClick={() => setOpen(index)}
              aria-label={`Photo ${index + 1} of ${shown.length}. Opens full screen`}
            >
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
            </button>
            <PhotoCredit photo={photo} className="text-muted" />
          </figure>
        ))}
      </div>
      {shown.length > 1 ? (
        <div className="mt-1 flex justify-end gap-4 text-sm text-ink">
          <button type="button" className="min-h-[44px] underline underline-offset-4" onClick={() => scrollStrip(-1)}>
            Previous
          </button>
          <button type="button" className="min-h-[44px] underline underline-offset-4" onClick={() => scrollStrip(1)}>
            Next
          </button>
        </div>
      ) : null}
      {open !== null ? (
        <PhotoViewer
          photos={shown}
          index={Math.min(open, shown.length - 1)}
          placeName={place.name}
          onMove={setOpen}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

function PhotoViewer({
  photos,
  index,
  placeName,
  onMove,
  onClose,
}: {
  photos: PlacePhotoRef[];
  index: number;
  placeName: string;
  onMove: (index: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const startIndex = useRef(index);

  useEffect(() => {
    dialog.current?.showModal();
    const node = strip.current;
    if (node) node.scrollLeft = startIndex.current * node.clientWidth;
  }, []);

  function show(next: number) {
    const node = strip.current;
    if (node && next >= 0 && next < photos.length) node.scrollTo({ left: next * node.clientWidth, behavior: "smooth" });
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        show(index + (event.key === "ArrowRight" ? 1 : -1));
      }}
      aria-label={`Photos of ${placeName}`}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0 text-white"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-2">
          <span>{`${index + 1} / ${photos.length}`}</span>
          <button type="button" className="min-h-[44px] underline underline-offset-4" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <div
          ref={strip}
          className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
          onScroll={(event) => {
            const node = event.currentTarget;
            const next = Math.min(photos.length - 1, Math.max(0, Math.round(node.scrollLeft / node.clientWidth)));
            if (next !== index) onMove(next);
          }}
        >
          {photos.map((photo, position) => (
            <img
              key={photo.name}
              src={placePhotoMediaPath(photo.name)}
              alt={`${placeName}, photo ${position + 1} of ${photos.length}`}
              loading="lazy"
              className="h-full w-full shrink-0 snap-start object-contain"
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-2">
          <button
            type="button"
            className="min-h-[44px] underline underline-offset-4 disabled:opacity-40"
            disabled={index === 0}
            onClick={() => show(index - 1)}
          >
            Previous
          </button>
          <PhotoCredit photo={photos[index]} className="text-center text-white/80" />
          <button
            type="button"
            className="min-h-[44px] underline underline-offset-4 disabled:opacity-40"
            disabled={index === photos.length - 1}
            onClick={() => show(index + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </dialog>
  );
}

function PhotoCredit({ photo, className }: { photo: PlacePhotoRef; className: string }) {
  if (photo.attributions.length === 0) return <span />;
  return (
    <p className={`mt-1 text-[11px] leading-4 ${className}`}>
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
    </p>
  );
}
