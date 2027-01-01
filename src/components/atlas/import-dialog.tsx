"use client";

import { EVERYWHERE, mapForPlace } from "@via-mx/shared/domain/filing";
import { useEffect, useRef, useState } from "react";

import { Button, Modal, controlClass } from "@/components/ui";
import type { ActionResult } from "@/lib/actions/atlas";
import { importPlacesAction, matchRowsAction, undoImportAction } from "@/lib/actions/import";
import type { ClientMap, PlaceSearchResult } from "@/lib/domain/types";
import { IMPORT_BATCH, MATCH_BATCH, MONTHLY_IMPORT_LOOKUPS, readSavedFile, type ImportItem, type ImportResult, type MatchStatus, type RowMatch, type SavedList, type SavedRow } from "@/lib/import/google-lists";

interface FoundRow {
  key: string;
  row: SavedRow;
  match: RowMatch;
}

interface FoundList {
  name: string;
  mapId: string;
  rows: FoundRow[];
}

interface ImportedPart {
  mapId: string;
  placeIds: string[];
  listIds: string[];
}

type Step = "file" | "lists" | "finding" | "review" | "saving" | "done";

/** Each place goes to the city it is in, and to Everywhere if there is no map for that city. */
const SORT = "sort";
const UNDO_KEY = "via-mx:last-import";
const LEFT_OUT: [MatchStatus, string][] = [
  ["saved", "Already saved"],
  ["missing", "Not found on Google"],
  ["failed", "Couldn't be looked up, try again later"],
  ["limit", `Over this month's limit of ${MONTHLY_IMPORT_LOOKUPS}`],
];

function lastImport(): ImportedPart[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(UNDO_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as ImportedPart[]) : [];
  } catch {
    return [];
  }
}

function rememberImport(parts: ImportedPart[]) {
  try {
    if (parts.length > 0) localStorage.setItem(UNDO_KEY, JSON.stringify(parts));
    else localStorage.removeItem(UNDO_KEY);
  } catch {
    // Private mode can reject storage; undo still works until this window closes.
  }
}

function count(parts: ImportedPart[]): number {
  return parts.reduce((total, part) => total + part.placeIds.length, 0);
}

function places(total: number): string {
  return `${total} ${total === 1 ? "place" : "places"}`;
}

/** Brings lists saved in Google Maps onto a map. Nothing is added until the person has seen the matches. */
export function ImportDialog({
  maps,
  openMapId,
  onChanged,
  onClose,
}: {
  maps: readonly ClientMap[];
  openMapId: string;
  onChanged: (mapId: string) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("file");
  const [error, setError] = useState<string | null>(null);
  const [lists, setLists] = useState<(SavedList & { mapId: string })[]>([]);
  const [found, setFound] = useState<FoundList[]>([]);
  const [chosen, setChosen] = useState<Record<string, PlaceSearchResult | undefined>>({});
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [undoable, setUndoable] = useState<ImportedPart[]>(lastImport);
  const [failed, setFailed] = useState<string[]>([]);
  const [undoing, setUndoing] = useState(false);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const wanted = lists.filter((list) => list.mapId !== "");
  const wantedCount = wanted.reduce((total, list) => total + list.rows.length, 0);
  const chosenCount = Object.values(chosen).filter(Boolean).length;
  const mapTitle = (id: string) => maps.find((map) => map.id === id)?.title ?? (id === SORT ? "your cities" : "Everywhere");

  async function readFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const read: (SavedList & { mapId: string })[] = [];
    const unreadable: string[] = [];
    for (const file of Array.from(files)) {
      try {
        const list = readSavedFile(file.name, await file.text());
        if (list.rows.length > 0) read.push({ ...list, mapId: SORT });
        else unreadable.push(file.name);
      } catch {
        unreadable.push(file.name);
      }
    }
    if (unreadable.length > 0) setError(`No saved places in ${unreadable.join(", ")}.`);
    if (read.length === 0) return;
    setLists(read);
    setStep("lists");
  }

  async function findPlaces() {
    setError(null);
    setStep("finding");
    setProgress({ done: 0, total: wantedCount });
    const results: FoundList[] = [];
    const picks: Record<string, PlaceSearchResult> = {};
    let done = 0;
    for (const [listIndex, list] of wanted.entries()) {
      const rows: FoundRow[] = [];
      for (let start = 0; start < list.rows.length; start += MATCH_BATCH) {
        const batch = list.rows.slice(start, start + MATCH_BATCH);
        // Notes stay in the browser until the person decides to import.
        const result = await matchRowsAction(list.mapId === SORT ? null : list.mapId, batch.map((row) => ({ ...row, note: null }))).catch(() => null);
        if (!open.current) return;
        batch.forEach((row, index) => {
          const match: RowMatch = result?.ok ? result.data[index] : { status: "failed", options: [], reason: null };
          const key = `${listIndex}:${start + index}`;
          rows.push({ key, row, match });
          if (match.status === "matched") picks[key] = match.options[0];
        });
        if (!result?.ok) setError(result?.error ?? "Some places couldn't be looked up.");
        done += batch.length;
        setProgress({ done, total: wantedCount });
      }
      results.push({ name: list.name, mapId: list.mapId, rows });
    }
    setFound(results);
    setChosen(picks);
    setStep("review");
  }

  /** The chosen places of one list, split by the map each goes to. */
  function byMap(list: FoundList): { name: string; mapId: string; items: ImportItem[] }[] {
    const groups = new Map<string, ImportItem[]>();
    for (const { key, row } of list.rows) {
      const place = chosen[key];
      if (!place) continue;
      const mapId = list.mapId === SORT ? (mapForPlace(place, maps, null) ?? EVERYWHERE) : list.mapId;
      groups.set(mapId, [...(groups.get(mapId) ?? []), { place, note: row.note }]);
    }
    return [...groups].map(([mapId, items]) => ({ name: list.name, mapId, items }));
  }

  async function save() {
    setError(null);
    setStep("saving");
    setProgress({ done: 0, total: chosenCount });
    const parts: ImportedPart[] = [];
    const missed: string[] = [];
    let done = 0;
    for (const { name, mapId, items } of found.flatMap(byMap)) {
      const part: ImportedPart = { mapId, placeIds: [], listIds: [] };
      let listId: string | null = null;
      for (let start = 0; start < items.length; start += IMPORT_BATCH) {
        const batch = items.slice(start, start + IMPORT_BATCH);
        const result: ActionResult<ImportResult> | null = await importPlacesAction({ mapId, listId, listName: name, items: batch }).catch(() => null);
        if (result?.ok) {
          listId = result.data.listId;
          part.mapId = result.data.mapId;
          if (result.data.listCreated) part.listIds.push(result.data.listId);
          part.placeIds.push(...result.data.placeIds);
          missed.push(...result.data.failed);
        } else {
          setError(result?.error ?? "Some places couldn't be added.");
          missed.push(...batch.map((item) => item.place.name));
        }
        // Saved after every batch, so an import that stops halfway can still be undone.
        if (part.placeIds.length > 0 || part.listIds.length > 0) rememberImport([...parts, part]);
        done += batch.length;
        setProgress({ done, total: chosenCount });
      }
      if (part.placeIds.length > 0 || part.listIds.length > 0) parts.push(part);
    }
    setUndoable(parts);
    setFailed(missed);
    setStep("done");
    if (parts.length > 0) onChanged(parts.some((part) => part.mapId === openMapId) ? openMapId : parts[0].mapId);
  }

  async function undo() {
    if (!window.confirm(`Remove the ${places(count(undoable))} from your last import? Anything you've added to them since, such as notes or visits, goes too.`)) return;
    setError(null);
    setUndoing(true);
    let left = undoable;
    for (const part of undoable) {
      const result = await undoImportAction(part).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? "Couldn't undo everything. Try again.");
        break;
      }
      left = left.slice(1);
    }
    setUndoing(false);
    rememberImport(left);
    setUndoable(left);
    onChanged(openMapId);
    if (left.length === 0) onClose();
  }

  function close() {
    if (step === "saving" || undoing) return;
    if ((step === "finding" || step === "review") && !window.confirm("Close without importing? Places already looked up still count towards this month's limit.")) return;
    onClose();
  }

  return (
    <Modal title="Import from Google Maps" onClose={close}>
      <div className="space-y-4 text-sm" data-import-step={step}>
        {step === "file" ? (
          <>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Open{" "}
                <a className="font-medium text-sea underline" href="https://takeout.google.com" target="_blank" rel="noreferrer">
                  takeout.google.com
                </a>{" "}
                and choose only <strong>Saved</strong>.
              </li>
              <li>Google emails you a download. Open it and unzip it.</li>
              <li>Add the files from the Saved folder here. Each file is one of your lists.</li>
            </ol>
            <label className="block">
              <span className="mb-1.5 block font-medium">Your list files</span>
              <input type="file" multiple accept=".csv,.json" className="block w-full border border-line p-3" data-import-files onChange={(event) => void readFiles(event.target.files)} />
            </label>
            <p className="text-muted">You&apos;ll see every match before anything is added.</p>
            {count(undoable) > 0 ? (
              <Button variant="danger" disabled={undoing} onClick={() => void undo()} data-import-undo>
                {undoing ? "Removing…" : `Undo last import (${places(count(undoable))})`}
              </Button>
            ) : null}
          </>
        ) : null}

        {step === "lists" ? (
          <>
            <p className="text-muted">Choose where each list goes.</p>
            <ul className="space-y-3">
              {lists.map((list, index) => (
                <li key={`${index}:${list.name}`}>
                  <label className="block">
                    <span className="mb-1 block font-medium">
                      {list.name} <span className="font-normal text-muted">{places(list.rows.length)}</span>
                    </span>
                    <select
                      className={controlClass}
                      value={list.mapId}
                      data-import-list={list.name}
                      onChange={(event) => setLists((current) => current.map((item, at) => (at === index ? { ...item, mapId: event.target.value } : item)))}
                    >
                      <option value={SORT}>Sort into my cities</option>
                      {maps.filter((map) => !map.isEverywhere).map((map) => (
                        <option key={map.id} value={map.id}>
                          {map.title} {map.kind === "trip" ? "(trip)" : "(city)"}
                        </option>
                      ))}
                      <option value="">Don&apos;t import</option>
                    </select>
                  </label>
                </li>
              ))}
            </ul>
            {wantedCount > MONTHLY_IMPORT_LOOKUPS ? (
              <p className="text-danger">You can look up about {MONTHLY_IMPORT_LOOKUPS} places a month. The rest will be left out for now.</p>
            ) : null}
            <Button variant="solid" disabled={wantedCount === 0} onClick={() => void findPlaces()} data-import-find>
              Find {places(wantedCount)}
            </Button>
          </>
        ) : null}

        {step === "finding" || step === "saving" ? (
          <div className="space-y-2" role="status">
            <p className="font-medium">
              {step === "finding" ? "Finding" : "Adding"} {progress.done} of {progress.total}
            </p>
            <progress className="w-full" value={progress.done} max={Math.max(progress.total, 1)} />
          </div>
        ) : null}

        {step === "review" ? (
          <>
            {found.map((list, index) => (
              <ReviewList
                key={`${index}:${list.name}`}
                list={list}
                mapTitle={mapTitle(list.mapId)}
                goesTo={(place) => (list.mapId === SORT ? mapTitle(mapForPlace(place, maps, null) ?? EVERYWHERE) : null)}
                chosen={chosen}
                onChoose={(key, place) => setChosen((current) => ({ ...current, [key]: place }))}
              />
            ))}
            <Button variant="solid" disabled={chosenCount === 0} onClick={() => void save()} data-import-save>
              Import {places(chosenCount)}
            </Button>
          </>
        ) : null}

        {step === "done" ? (
          <>
            <p className="font-medium" data-import-result>
              Added {places(count(undoable))}.
            </p>
            {failed.length > 0 ? <p className="text-danger">Not added: {failed.join(", ")}</p> : null}
            <div className="flex flex-wrap gap-3">
              <Button variant="solid" disabled={undoing} onClick={onClose}>
                See them on the map
              </Button>
              {count(undoable) > 0 ? (
                <Button variant="danger" disabled={undoing} onClick={() => void undo()} data-import-undo>
                  {undoing ? "Removing…" : "Undo import"}
                </Button>
              ) : null}
            </div>
            <p className="text-muted">You can also undo it later from this screen, in this browser, until your next import.</p>
          </>
        ) : null}

        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ReviewList({
  list,
  mapTitle,
  goesTo,
  chosen,
  onChoose,
}: {
  list: FoundList;
  mapTitle: string;
  goesTo: (place: PlaceSearchResult) => string | null;
  chosen: Record<string, PlaceSearchResult | undefined>;
  onChoose: (key: string, place: PlaceSearchResult | undefined) => void;
}) {
  const matched = list.rows.filter((item) => item.match.status === "matched");
  const unsure = list.rows.filter((item) => item.match.status === "check");
  return (
    <section className="space-y-3 border border-line p-3" data-import-review={list.name}>
      <h3 className="font-medium">
        {list.name} <span className="font-normal text-muted">to {mapTitle}</span>
      </h3>
      {unsure.length > 0 ? (
        <div className="space-y-3">
          <p className="font-medium text-rose">Check these ({unsure.length})</p>
          {unsure.map(({ key, row, match }) => (
            <fieldset key={key} className="space-y-1">
              <legend>
                <span className="font-medium">{row.name}</span> <span className="text-muted">{match.reason}</span>
              </legend>
              {match.options.map((place) => (
                <label key={place.googlePlaceId} className="flex min-h-11 items-center gap-3">
                  <input type="radio" name={key} className="h-5 w-5 shrink-0" checked={chosen[key]?.googlePlaceId === place.googlePlaceId} onChange={() => onChoose(key, place)} />
                  <PlaceLabel place={place} goesTo={goesTo(place)} />
                </label>
              ))}
              <label className="flex min-h-11 items-center gap-3">
                <input type="radio" name={key} className="h-5 w-5 shrink-0" checked={!chosen[key]} onChange={() => onChoose(key, undefined)} />
                <span>Leave it out</span>
              </label>
            </fieldset>
          ))}
        </div>
      ) : null}
      {matched.length > 0 ? (
        <details open={unsure.length === 0}>
          <summary className="min-h-11 cursor-pointer py-2 font-medium">Matched ({matched.length})</summary>
          {matched.map(({ key, match }) => (
            <label key={key} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={Boolean(chosen[key])} onChange={(event) => onChoose(key, event.target.checked ? match.options[0] : undefined)} />
              <PlaceLabel place={match.options[0]} goesTo={goesTo(match.options[0])} />
            </label>
          ))}
        </details>
      ) : null}
      {LEFT_OUT.map(([status, label]) => {
        const rows = list.rows.filter((item) => item.match.status === status);
        return rows.length > 0 ? (
          <details key={status}>
            <summary className="min-h-11 cursor-pointer py-2 text-muted">
              {label} ({rows.length})
            </summary>
            <p>{rows.map((item) => item.row.name).join(", ")}</p>
          </details>
        ) : null;
      })}
    </section>
  );
}

function PlaceLabel({ place, goesTo }: { place: PlaceSearchResult; goesTo: string | null }) {
  return (
    <span className="min-w-0">
      <span className="block">{place.name}</span>
      {place.address ? <span className="block text-xs text-muted">{place.address}</span> : null}
      {goesTo ? <span className="block text-xs font-medium text-sea">To {goesTo}</span> : null}
    </span>
  );
}
