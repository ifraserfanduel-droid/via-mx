"use client";

import { useState } from "react";

import { CompositionEditor } from "@/components/atlas/composition-editor";
import { PlaceActions } from "@/components/atlas/place-actions";
import { PlacePin } from "@/components/map/place-pin";
import { PinIconPicker, PricePicker, TagPicker } from "@/components/atlas/place-attributes";
import { PlacePhotos } from "@/components/atlas/place-photos";
import { Button, controlClass } from "@/components/ui";
import { SourceChips } from "@/components/atlas/source-chips";
import { CredibleCreatorQuotes } from "@/components/atlas/source-verdict";
import { HeardFrom, emptyHeard, heardSource, type HeardFromValue } from "@/components/atlas/heard-from";
import { PasteLink } from "@/components/atlas/paste-link";
import { addPlaceSourceAction, addStopAction, deletePlaceAction, markVisitedAction, updatePlaceAction, type ActionResult } from "@/lib/actions/atlas";
import { formatReviewCount, hoursForToday, priceLabel, todayIso } from "@/lib/domain/text";
import type { AtlasBundle, ItineraryStopRecord, ListRecord, NoteSourceLink, PlaceNoteRecord, PlaceRecord, PlaceSourceRecord, PlanSettings, TripDayRecord } from "@/lib/domain/types";
import { notesForPlace } from "@/lib/sources/present";
import { mapEmojiContext } from "@/lib/places/locale";
import { pinProps } from "@/lib/places/pin-view";
import { tagLabel } from "@/lib/places/taxonomy";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

export function PlaceCard({
  place,
  list,
  map,
  readOnly,
  pending,
  onBack,
  onCommit,
  onShowOnMap,
  viewer,
  authorName,
  sources = [],
  placeNotes = [],
  noteLinks = [],
  verdicts = [],
  planSettings,
  days = [],
  stops = [],
  lists = [],
  publicMap = false,
  onAskRefresh,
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
  verdicts?: SourceVerdictRecord[];
  planSettings?: PlanSettings | null;
  days?: TripDayRecord[];
  stops?: ItineraryStopRecord[];
  lists?: ListRecord[];
  publicMap?: boolean;
  onAskRefresh?: (prompt: string) => void;
}) {
  const [notes, setNotes] = useState(place.personalNotes ?? "");
  const [visitedOn, setVisitedOn] = useState(place.visitedOn ?? todayIso());
  const [icon, setIcon] = useState(place.icon);
  const [tags, setTags] = useState(place.tags);
  const [priceLevel, setPriceLevel] = useState(place.priceLevel);
  const [heard, setHeard] = useState<HeardFromValue>(emptyHeard);
  const [noteBody, setNoteBody] = useState("");
  const [pasting, setPasting] = useState(false);
  const [dayId, setDayId] = useState(days[0]?.id ?? "");
  const placeSources = sources.filter((source) => source.placeId === place.id);
  const placeVerdicts = verdicts.filter((verdict) => verdict.placeId === place.id);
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
        {placeSources.length > 0 ? (
          <SourceChips
            sources={placeSources}
            publicMap={publicMap}
            verdicts={placeVerdicts}
            settings={planSettings}
            showVerdicts={!publicMap}
            onAskRefresh={onAskRefresh}
          />
        ) : (
          <p className="text-sm text-muted">No source recorded yet.</p>
        )}
        {recorded.map(({ note, sources: attached, missing }) => (
          <div key={note.id} className="rounded-2xl bg-paper px-3 py-2">
            <p className="text-sm leading-6">{note.body}</p>
            {missing ? (
              <p className="mt-1 text-xs text-muted">Source not recorded</p>
            ) : (
              <div className="mt-2">
                <SourceChips
                  sources={attached}
                  publicMap={publicMap}
                  verdicts={placeVerdicts}
                  settings={planSettings}
                  showVerdicts={!publicMap}
                  onAskRefresh={onAskRefresh}
                />
              </div>
            )}
          </div>
        ))}
        {place.researchNotes && !recorded.some((item) => item.note.body === place.researchNotes?.trim()) ? (
          <div className="rounded-2xl bg-paper px-3 py-2">
            <p className="text-sm leading-6">{place.researchNotes}</p>
            <p className="mt-1 text-xs text-muted">Source not recorded</p>
          </div>
        ) : null}
      </section>
      {!publicMap ? (
        <CredibleCreatorQuotes sources={placeSources} verdicts={placeVerdicts} settings={planSettings} />
      ) : null}
      {!readOnly && onCommit ? (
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
          <form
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
          </form>
          <Button variant="ghost" className="min-h-11" onClick={() => setPasting((value) => !value)}>
            Paste a link
          </Button>
          {pasting ? (
            <PasteLink mapId={place.mapId} lists={lists} placeId={place.id} pending={Boolean(pending)} onCommit={onCommit} onClose={() => setPasting(false)} />
          ) : null}
        </div>
      ) : null}
      {readOnly ? (
        place.personalNotes ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Notes</h3>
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
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Remove ${place.name} from this map?`)) return;
              onCommit?.(deletePlaceAction(place.mapId, place.id));
            }}
          >
            Remove place
          </Button>
        </div>
      )}
    </article>
  );
}
