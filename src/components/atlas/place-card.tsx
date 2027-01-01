"use client";

import { useState } from "react";

import { CompositionEditor } from "@/components/atlas/composition-editor";
import { PlaceActions } from "@/components/atlas/place-actions";
import { PlacePin } from "@/components/map/place-pin";
import { PinIconPicker, PricePicker, TagPicker } from "@/components/atlas/place-attributes";
import { PlacePhotos } from "@/components/atlas/place-photos";
import { Button, controlClass } from "@/components/ui";
import { SourceChips } from "@/components/atlas/source-chips";
import { HeardFrom, emptyHeard, heardSource, type HeardFromValue } from "@/components/atlas/heard-from";
import { PasteLink } from "@/components/atlas/paste-link";
import { addPlaceSourceAction, addStopAction, deletePlaceAction, keepPlaceAction, markVisitedAction, shareMyNoteAction, shareNotesOnTripAction, takePlaceOffTripAction, tripsUsingAction, updatePlaceAction, type ActionResult } from "@/lib/actions/atlas";
import { notesTitle } from "@via-mx/shared/domain/place-notes";
import { keptText, usedOnTripsText } from "@via-mx/shared/domain/trip-places";
import { formatReviewCount, hoursForToday, priceLabel, todayIso } from "@/lib/domain/text";
import type { AtlasBundle, ItineraryStopRecord, ListRecord, NoteSourceLink, PlaceNoteRecord, PlaceRecord, PlaceSourceRecord, TripDayRecord } from "@/lib/domain/types";
import { notesForPlace } from "@/lib/sources/present";
import { mapEmojiContext } from "@/lib/places/locale";
import { pinProps } from "@/lib/places/pin-view";
import { tagLabel } from "@/lib/places/taxonomy";

export function PlaceCard({
  place,
  list,
  map,
  readOnly: cardReadOnly,
  pending,
  onBack,
  onCommit,
  onShowOnMap,
  viewer,
  authorName,
  sources = [],
  placeNotes = [],
  noteLinks = [],
  days = [],
  stops = [],
  lists = [],
  publicMap = false,
  canKeep = false,
}: {
  place: PlaceRecord;
  list: ListRecord | undefined;
  map: { countryCode?: string | null; centerLat: number; centerLng: number };
  readOnly?: boolean;
  pending?: boolean;
  onBack: () => void;
  onCommit?: (result: Promise<ActionResult<AtlasBundle>>) => void;
  onShowOnMap?: () => void;
  viewer?: { lat: number; lng: number } | null;
  authorName?: string | null;
  sources?: PlaceSourceRecord[];
  placeNotes?: PlaceNoteRecord[];
  noteLinks?: NoteSourceLink[];
  days?: TripDayRecord[];
  stops?: ItineraryStopRecord[];
  lists?: ListRecord[];
  publicMap?: boolean;
  canKeep?: boolean;
}) {
  // A place from someone else's city can be planned with, but only they can change it.
  const readOnly = cardReadOnly || place.linked?.mine === false;
  const [notes, setNotes] = useState(place.personalNotes ?? "");
  const [visitedOn, setVisitedOn] = useState(place.visitedOn ?? todayIso());
  const [icon, setIcon] = useState(place.icon);
  const [tags, setTags] = useState(place.tags);
  const [priceLevel, setPriceLevel] = useState(place.priceLevel);
  const [heard, setHeard] = useState<HeardFromValue>(emptyHeard);
  const [noteBody, setNoteBody] = useState("");
  const [pasting, setPasting] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [dayId, setDayId] = useState(days[0]?.id ?? "");
  const placeSources = sources.filter((source) => source.placeId === place.id);
  const recorded = notesForPlace(place.id, placeNotes, sources, noteLinks);
  const pin = pinProps(place, list, mapEmojiContext(map).countryCode);
  const hours = hoursForToday(place.weekdayHours);
  const reviews = formatReviewCount(place.userRatingsTotal);
  const price = priceLabel(place.priceLevel);

  return (
    <article className="flex flex-col gap-4 p-4">
      <button type="button" className="self-start text-sm font-medium text-sea" onClick={onBack}>
        Back to list
      </button>
      <div className="flex items-start gap-3">
        <span className="origin-top-left scale-110">
          <PlacePin slices={pin.slices} recipe={pin.recipe} name={place.name} size={44} />
        </span>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{list?.name ?? "Place"}</p>
          <h2 className="font-serif text-3xl leading-tight tracking-tight">{place.name}</h2>
          {authorName ? <p className="text-xs text-muted">Added by {authorName}</p> : null}
        </div>
      </div>
      <CompositionEditor place={place} context={mapEmojiContext(map)} readOnly={readOnly} pending={pending} onCommit={onCommit} />
      <PlacePhotos place={place} />
      <PlaceActions place={place} origin={viewer} onShowOnMap={onShowOnMap} />
      <p className="text-sm text-ink">
        {place.rating != null ? <span className="font-semibold">{place.rating.toFixed(1)}</span> : "No rating yet"}
        {reviews ? <span className="text-muted"> · {reviews}</span> : null}
        {price ? <span className="text-muted"> · {price}</span> : null}
      </p>
      {readOnly ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={place.visited ? "primary" : "clay"}
            disabled={pending}
            onClick={() =>
              onCommit?.(
                markVisitedAction(place.mapId, {
                  placeId: place.id,
                  visited: !place.visited,
                  visitedOn: place.visited ? place.visitedOn : visitedOn,
                  personalNotes: notes,
                  isFavorite: place.isFavorite,
                }),
              )
            }
          >
            {place.visited ? "Visited" : "Mark as visited"}
          </Button>
          <Button
            variant="line"
            disabled={pending}
            onClick={() =>
              onCommit?.(
                markVisitedAction(place.mapId, {
                  placeId: place.id,
                  visited: place.visited,
                  isFavorite: !place.isFavorite,
                  personalNotes: notes,
                }),
              )
            }
          >
            {place.isFavorite ? "Favorited" : "Favorite"}
          </Button>
        </div>
      )}
      {place.address ? <p className="text-sm text-muted">{place.address}</p> : null}
      {hours ? <p className="text-sm">{hours}</p> : null}
      {place.weekdayHours.length > 1 ? (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer text-ink">Weekly hours</summary>
          <ul className="mt-2 space-y-1">
            {place.weekdayHours.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {place.tags.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {place.tags.map((tag) => (
            <li key={tag} className="rounded-full bg-paper-2 px-2.5 py-1 text-xs text-muted">
              {tagLabel(tag)}
            </li>
          ))}
        </ul>
      ) : null}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-gold">Where we heard about it</h3>
        {placeSources.length > 0 ? <SourceChips sources={placeSources} publicMap={publicMap} /> : <p className="text-sm text-muted">No source recorded yet.</p>}
        {recorded.map(({ note, sources: attached, missing }) => (
          <div key={note.id} className="rounded-2xl bg-paper px-3 py-2">
            <p className="text-sm leading-6">{note.body}</p>
            {missing ? <p className="mt-1 text-xs text-muted">Source not recorded</p> : <div className="mt-2"><SourceChips sources={attached} publicMap={publicMap} /></div>}
          </div>
        ))}
        {place.researchNotes && !recorded.some((item) => item.note.body === place.researchNotes?.trim()) ? (
          <div className="rounded-2xl bg-paper px-3 py-2">
            <p className="text-sm leading-6">{place.researchNotes}</p>
            <p className="mt-1 text-xs text-muted">Source not recorded</p>
          </div>
        ) : null}
      </section>
      {!cardReadOnly && onCommit ? (
        <div className="space-y-3">
          {days.length > 0 ? (
            <div className="flex gap-2">
              <select className={controlClass} value={dayId} onChange={(event) => setDayId(event.target.value)}>
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    Day {day.dayNumber}
                    {day.title ? ` · ${day.title}` : ""}
                  </option>
                ))}
              </select>
              <Button
                variant="solid"
                className="min-h-11"
                disabled={pending || !dayId}
                onClick={() => {
                  const duplicate = stops.some((stop) => stop.dayId === dayId && stop.placeId === place.id);
                  if (duplicate && !window.confirm("That place is already on this day. Add it again?")) return;
                  onCommit(addStopAction(place.mapId, { dayId, placeId: place.id, confirmDuplicate: duplicate }));
                }}
              >
                Add to day
              </Button>
            </div>
          ) : null}
          {place.linked?.mine === false ? null : <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              const source = heardSource(heard);
              if (!noteBody.trim() && !source) return;
              onCommit(
                addPlaceSourceAction(place.mapId, place.id, source ? [source] : [], noteBody.trim() || null).then((result) => {
                  if (result.ok) {
                    setNoteBody("");
                    setHeard(emptyHeard);
                  }
                  return result;
                }),
              );
            }}
          >
            <label className="block text-sm">
              Add a note
              <textarea className={controlClass} rows={2} value={noteBody} onChange={(event) => setNoteBody(event.target.value)} />
            </label>
            <HeardFrom value={heard} onChange={setHeard} />
            <Button type="submit" variant="solid" className="min-h-11" disabled={pending}>
              Save note
            </Button>
          </form>}
          {place.linked ? null : <Button variant="ghost" className="min-h-11" onClick={() => setPasting((value) => !value)}>
            Paste a link
          </Button>}
          {pasting ? (
            <PasteLink mapId={place.mapId} lists={lists} placeId={place.id} pending={Boolean(pending)} onCommit={onCommit} onClose={() => setPasting(false)} />
          ) : null}
        </div>
      ) : null}
      {readOnly ? (
        place.personalNotes ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{place.linked ? "Their notes" : "Your notes"}</h3>
            <p className="mt-1 text-sm leading-6">{place.personalNotes}</p>
          </section>
        ) : null
      ) : (
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">Your notes</span>
            <textarea className={`${controlClass} h-24 py-2`} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">Visit date</span>
            <input className={controlClass} type="date" value={visitedOn} onChange={(event) => setVisitedOn(event.target.value)} />
          </label>
          <div className="space-y-2">
            <p className="text-sm font-medium">Pin icon</p>
            <PinIconPicker selectedId={icon} onSelect={setIcon} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Tags</p>
            <TagPicker tags={tags} onChange={setTags} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Price</p>
            <PricePicker value={priceLevel} onChange={setPriceLevel} />
          </div>
          <Button
            variant="line"
            disabled={pending}
            onClick={() => onCommit?.(updatePlaceAction(place.mapId, place.id, { personalNotes: notes, icon, tags, priceLevel }))}
          >
            Save place
          </Button>
          {place.linked ? null : <Button
            variant="danger"
            disabled={pending}
            onClick={async () => {
              const trips = await tripsUsingAction({ placeId: place.id });
              const warning = trips.ok ? usedOnTripsText(trips.data, "place") : null;
              const question = [`Remove ${place.name} from this map?`, warning, "You can put it back for 30 days: open Places, then ···, then Recently deleted."];
              if (!window.confirm(question.filter(Boolean).join(" "))) return;
              onCommit?.(deletePlaceAction(place.mapId, place.id));
            }}
          >
            Remove place
          </Button>}
        </div>
      )}
      {(place.othersNotes ?? []).map((note) => (
        <section key={`${note.by}:${note.body}`} data-others-note>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{notesTitle(note.by)}</h3>
          <p className="mt-1 whitespace-pre-line text-sm leading-6">{note.body}</p>
        </section>
      ))}
      {place.sharesNotes !== undefined && !cardReadOnly && onCommit ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5"
            data-share-my-note
            checked={place.sharesNotes}
            disabled={pending}
            onChange={(event) => onCommit(shareMyNoteAction(place.mapId, place.id, event.target.checked))}
          />
          Show your notes to people on this map
        </label>
      ) : null}
      {place.linked?.mine && !cardReadOnly && onCommit ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5"
            data-share-notes
            checked={place.linked.shareNotes}
            disabled={pending}
            onChange={(event) => onCommit(shareNotesOnTripAction(place.mapId, place.id, event.target.checked))}
          />
          Show your notes to people on this trip
        </label>
      ) : null}
      {canKeep ? (
        <div className="space-y-1">
          <Button
            variant="line"
            data-keep-place
            disabled={pending}
            onClick={async () => {
              const result = await keepPlaceAction(place.mapId, place.id);
              setKept(result.ok ? keptText(place.name, result.data) : result.error);
            }}
          >
            Keep in my city
          </Button>
          {kept ? <p role="status" className="text-sm">{kept}</p> : null}
        </div>
      ) : null}
      {place.linked && !cardReadOnly && onCommit ? (
        <div className="space-y-1">
          <Button variant="danger" data-off-trip disabled={pending} onClick={() => onCommit(takePlaceOffTripAction(place.mapId, place.id))}>
            Remove from trip
          </Button>
          <p className="text-xs text-muted">
            {place.linked.mine ? "It also comes out of the day plan, but stays in your city." : "It also comes out of the day plan, but stays in its owner's city."}
          </p>
        </div>
      ) : null}
    </article>
  );
}
