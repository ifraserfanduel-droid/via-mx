"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { PasteLink } from "@/components/atlas/paste-link";
import { Button, controlClass } from "@/components/ui";
import {
  acceptProposalAction,
  addStopAction,
  discardProposalAction,
  generatePlanAction,
  moveStopAction,
  moveStopToDayAction,
  refreshLegsAction,
  removeStopAction,
  setupPlanAction,
  swapStopAction,
  updateStopPlanAction,
  type ActionResult,
} from "@/lib/actions/atlas";
import type { AtlasBundle, AtlasSnapshot, ItineraryStopRecord, PlanBudget, PlanPace, PlanSettings, PlanTransport, PlaceRecord, SwapAlternative } from "@/lib/domain/types";
import { dayIsOutside, expandDates } from "@/lib/plan/dates";
import { dayStyle } from "@/lib/plan/colors";
import { modeLabel } from "@/lib/plan/estimate";
import { pointKey } from "@/lib/plan/polyline";
import { scheduleDay } from "@/lib/plan/schedule";

const PACES: PlanPace[] = ["Relaxed", "Balanced", "Packed"];
const BUDGETS: PlanBudget[] = ["$", "$$", "$$$", "Mix"];
const TRANSPORTS: { id: PlanTransport; label: string }[] = [
  { id: "walk_taxi", label: "Walk + taxi" },
  { id: "bike", label: "Bike" },
  { id: "car", label: "Car" },
];

export function PlanPanel({
  snapshot,
  pending,
  dayId,
  onDay,
  onCommit,
  onSelect,
  canEdit,
}: {
  snapshot: AtlasSnapshot;
  pending: boolean;
  dayId: string;
  onDay: (id: string) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
  onSelect: (id: string) => void;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(snapshot.days.length === 0);
  const [pasting, setPasting] = useState(false);
  const refreshed = useRef("");
  const days = [...snapshot.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const showingAll = dayId === "all";
  const active = showingAll ? null : days.find((day) => day.id === dayId) ?? days[0] ?? null;
  const needsTimes = snapshot.stops.some((stop, _, all) => {
    const siblings = all.filter((item) => item.dayId === stop.dayId).sort((a, b) => a.sortOrder - b.sortOrder);
    return siblings[0]?.id !== stop.id && stop.travelFromPrevMin == null;
  });

  useEffect(() => {
    if (!canEdit || !needsTimes || refreshed.current === snapshot.map.id) return;
    refreshed.current = snapshot.map.id;
    onCommit(refreshLegsAction(snapshot.map.id));
  }, [canEdit, needsTimes, onCommit, snapshot.map.id]);

  return (
    <div className="space-y-4 p-4" data-plan-panel>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl tracking-tight">Plan your trip</h2>
          <p className="text-sm text-muted">{snapshot.map.title} · uses the places saved on this map</p>
        </div>
        {days.length > 0 ? (
          <Button variant="ghost" className="min-h-11" onClick={() => setEditing((value) => !value)}>
            {editing ? "Close setup" : "Edit dates"}
          </Button>
        ) : null}
      </div>
      {snapshot.pendingProposal ? (
        <ProposalCard snapshot={snapshot} pending={pending} canEdit={canEdit} onCommit={onCommit} />
      ) : null}
      {editing ? (
        <PlanSetup snapshot={snapshot} pending={pending} canEdit={canEdit} onCommit={onCommit} onDone={() => setEditing(false)} />
      ) : null}
      {days.length > 0 ? (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((day, index) => {
              const style = dayStyle(index);
              const selected = active?.id === day.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  className="min-h-11 shrink-0 rounded-full border px-3 text-sm font-medium"
                  style={{
                    borderColor: style.color,
                    background: selected ? style.color : "transparent",
                    color: selected ? "#fff" : style.color,
                  }}
                  onClick={() => onDay(day.id)}
                >
                  Day {index + 1}
                  {day.date ? ` · ${shortDate(day.date)}` : ""}
                </button>
              );
            })}
            <button
              type="button"
              className={`min-h-11 shrink-0 rounded-full border border-line px-3 text-sm ${dayId === "all" ? "bg-ink text-white" : ""}`}
              onClick={() => onDay("all")}
            >
              All days
            </button>
          </div>
          {active ? (
            <DayTimeline
              snapshot={snapshot}
              dayId={active.id}
              pending={pending}
              canEdit={canEdit}
              onCommit={onCommit}
              onSelect={onSelect}
            />
          ) : (
            <ul className="space-y-2 text-sm">
              {days.map((day, index) => (
                <li key={day.id}>
                  <button type="button" className="min-h-11 font-medium" style={{ color: dayStyle(index).color }} onClick={() => onDay(day.id)}>
                    Day {index + 1}
                    {day.title ? ` · ${day.title}` : ""} · {snapshot.stops.filter((stop) => stop.dayId === day.id).length === 1 ? "1 stop" : `${snapshot.stops.filter((stop) => stop.dayId === day.id).length} stops`}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="inline-flex min-h-11 items-center rounded-full bg-[#1F4E8C] px-4 text-sm font-semibold text-white disabled:opacity-50"
            disabled={pending}
            onClick={() => onCommit(generatePlanAction(snapshot.map.id))}
          >
            Generate plan
          </button>
          {days.length > 0 ? (
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-50"
              disabled={pending}
              onClick={() => onCommit(generatePlanAction(snapshot.map.id, active?.id ?? null))}
            >
              {active ? "Regenerate day" : "Regenerate trip"}
            </button>
          ) : null}
          <Button variant="ghost" className="min-h-11" onClick={() => setPasting((value) => !value)}>
            Paste a link
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted">You can follow this plan. Editing stays with the host and editors.</p>
      )}
      {pasting && canEdit ? (
        <PasteLink mapId={snapshot.map.id} lists={snapshot.lists} pending={pending} onCommit={onCommit} onClose={() => setPasting(false)} />
      ) : null}
    </div>
  );
}

function PlanSetup({
  snapshot,
  pending,
  canEdit,
  onCommit,
  onDone,
}: {
  snapshot: AtlasSnapshot;
  pending: boolean;
  canEdit: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
  onDone: () => void;
}) {
  const settings = snapshot.map.planSettings ?? {};
  const [span, setSpan] = useState<"one" | "range">(snapshot.map.startDate && snapshot.map.startDate !== snapshot.map.endDate ? "range" : "one");
  const [startDate, setStartDate] = useState(snapshot.map.startDate ?? "");
  const [endDate, setEndDate] = useState(snapshot.map.endDate ?? snapshot.map.startDate ?? "");
  const [pace, setPace] = useState<PlanPace | "">(settings.pace ?? "");
  const [budget, setBudget] = useState<PlanBudget | "">(settings.budget ?? "");
  const [transport, setTransport] = useState<PlanTransport>(settings.transport ?? "walk_taxi");
  const [dietary, setDietary] = useState((settings.dietary ?? []).join(", "));
  const [rankBySources, setRankBySources] = useState(settings.rankBySources !== false);
  const [credibleMinFollowers, setCredibleMinFollowers] = useState(String(settings.credibleMinFollowers ?? 10_000));
  const [credibleMinViews, setCredibleMinViews] = useState(String(settings.credibleMinViews ?? 50_000));
  const [baseName, setBaseName] = useState(snapshot.map.tripBrief?.stayName ?? "");
  const dates = span === "one" && startDate ? [startDate] : expandDates(startDate, endDate || startDate);
  const outside = snapshot.days.filter((day) => startDate && (endDate || startDate) && dayIsOutside(day, startDate, endDate || startDate));

  return (
    <form
      className="space-y-4 rounded-2xl bg-paper p-3"
      data-plan-setup
      onSubmit={(event) => {
        event.preventDefault();
        if (!canEdit) return;
        const next: PlanSettings = {
          ...settings,
          ...(pace ? { pace } : {}),
          ...(budget ? { budget } : {}),
          transport,
          dietary: dietary.split(",").map((item) => item.trim()).filter(Boolean),
          rankBySources,
          credibleMinFollowers: Math.max(0, Math.floor(Number(credibleMinFollowers) || 10_000)),
          credibleMinViews: Math.max(0, Math.floor(Number(credibleMinViews) || 50_000)),
        };
        onCommit(
          setupPlanAction(snapshot.map.id, {
            startDate,
            endDate: span === "one" ? startDate : endDate || startDate,
            settings: next,
            bases: dates.map((date) => ({
              date,
              name: baseName || snapshot.map.tripBrief?.stayName || null,
              lat: snapshot.map.tripBrief?.stayLat ?? null,
              lng: snapshot.map.tripBrief?.stayLng ?? null,
            })),
          }).then((result) => {
            if (result.ok) onDone();
            return result;
          }),
        );
      }}
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">How long</p>
        <div className="mt-2 flex gap-2">
          <button type="button" className={`min-h-11 flex-1 rounded-full ${span === "one" ? "bg-[#1F4E8C] text-white" : "bg-card"}`} onClick={() => setSpan("one")}>
            One day
          </button>
          <button type="button" className={`min-h-11 flex-1 rounded-full ${span === "range" ? "bg-[#1F4E8C] text-white" : "bg-card"}`} onClick={() => setSpan("range")}>
            Whole trip
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">
          From
          <input className={controlClass} type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        {span === "range" ? (
          <label className="text-sm">
            To
            <input className={controlClass} type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </label>
        ) : null}
      </div>
      <label className="block text-sm">
        Where you are staying
        <input className={controlClass} value={baseName} placeholder="Hotel or a saved place" onChange={(event) => setBaseName(event.target.value)} />
      </label>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pace</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PACES.map((item) => (
            <button key={item} type="button" className={`min-h-11 rounded-full px-3 text-sm ${pace === item ? "bg-[#1F4E8C] text-white" : "bg-card"}`} onClick={() => setPace(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Budget</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {BUDGETS.map((item) => (
            <button key={item} type="button" className={`min-h-11 rounded-full px-3 text-sm ${budget === item ? "bg-[#1F4E8C] text-white" : "bg-card"}`} onClick={() => setBudget(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
      <label className="block text-sm">
        Food needs
        <input className={controlClass} value={dietary} placeholder="Vegan, gluten-free" onChange={(event) => setDietary(event.target.value)} />
      </label>
      <button
        type="button"
        className={`min-h-11 rounded-full px-3 text-sm ${rankBySources ? "bg-[#1F4E8C] text-white" : "bg-card"}`}
        aria-pressed={rankBySources}
        onClick={() => setRankBySources((value) => !value)}
      >
        Rank places seen in more places
      </button>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Credible creators</p>
        <p className="mt-1 text-xs text-muted">
          Social mentions count fully when the creator has at least this many followers or the post has at least this many views. Unknown counts stay as unverified at lower weight.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-sm">
            Min followers
            <input
              className={controlClass}
              type="number"
              min={0}
              step={1000}
              value={credibleMinFollowers}
              onChange={(event) => setCredibleMinFollowers(event.target.value)}
            />
          </label>
          <label className="text-sm">
            Min views
            <input
              className={controlClass}
              type="number"
              min={0}
              step={1000}
              value={credibleMinViews}
              onChange={(event) => setCredibleMinViews(event.target.value)}
            />
          </label>
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Getting around</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {TRANSPORTS.map((item) => (
            <button key={item.id} type="button" className={`min-h-11 rounded-full px-3 text-sm ${transport === item.id ? "bg-ink text-white" : "bg-card"}`} onClick={() => setTransport(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {outside.length > 0 ? (
        <p className="text-sm text-muted">{outside.length} existing day{outside.length === 1 ? "" : "s"} sit outside this range. They stay until you remove them from Days.</p>
      ) : null}
      <button
        type="submit"
        className="inline-flex min-h-11 items-center rounded-full bg-[#E54877] px-4 text-sm font-semibold text-white disabled:opacity-50"
        disabled={pending || !canEdit || !startDate}
      >
        Build it myself
      </button>
    </form>
  );
}

function DayTimeline({
  snapshot,
  dayId,
  pending,
  canEdit,
  onCommit,
  onSelect,
}: {
  snapshot: AtlasSnapshot;
  dayId: string;
  pending: boolean;
  canEdit: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
  onSelect: (id: string) => void;
}) {
  const day = snapshot.days.find((item) => item.id === dayId);
  const places = useMemo(() => new Map(snapshot.places.map((place) => [place.id, place])), [snapshot.places]);
  const stops = snapshot.stops.filter((stop) => stop.dayId === dayId).sort((a, b) => a.sortOrder - b.sortOrder);
  const [adding, setAdding] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  if (!day) return null;
  const scheduled = scheduleDay({
    date: day.date,
    dayStart: day.dayStart ?? snapshot.map.planSettings?.dayStart ?? "08:30",
    transport: snapshot.map.planSettings?.transport ?? "walk_taxi",
    base: day.baseLat != null && day.baseLng != null ? { lat: day.baseLat, lng: day.baseLng } : null,
    stops: stops.flatMap((stop) => {
      const place = places.get(stop.placeId);
      return place
        ? [{ id: stop.id, lat: place.lat, lng: place.lng, weekdayHours: place.weekdayHours, timeLabel: stop.timeLabel, durationMin: stop.durationMin }]
        : [];
    }),
  });
  const byId = new Map(scheduled.map((item) => [item.id, item]));

  function commitOrder(ordered: string[]) {
    onCommit(moveStopAction(snapshot.map.id, dayId, ordered).then(async (result) => {
      if (result.ok) await refreshLegsAction(snapshot.map.id, dayId);
      return result;
    }));
  }

  function move(stop: ItineraryStopRecord, direction: -1 | 1) {
    const index = stops.findIndex((item) => item.id === stop.id);
    const next = index + direction;
    if (next < 0 || next >= stops.length) return;
    const ordered = stops.map((item) => item.id);
    const [id] = ordered.splice(index, 1);
    ordered.splice(next, 0, id);
    commitOrder(ordered);
  }

  return (
    <div className="space-y-3" data-plan-timeline>
      <div>
        <h3 className="font-serif text-xl">{day.title || `Day ${day.dayNumber}`}</h3>
        <p className="text-sm text-muted">
          {stops.length} stops
          {day.baseName ? ` · staying at ${day.baseName}` : ""}
        </p>
      </div>
      <ol className="space-y-2">
        {stops.map((stop, index) => {
          const place = places.get(stop.placeId);
          if (!place) return null;
          const plan = byId.get(stop.id);
          const stored = legFor(snapshot, day, stops, places, index);
          const minutes = stored?.minutes ?? plan?.travelFromPrevMin ?? 0;
          const mode = stored?.mode ?? plan?.travelMode ?? "walking";
          const estimated = stored ? stored.estimated : true;
          const warning = plan?.warning || plan?.legWarning;
          return (
            <li
              key={stop.id}
              draggable={canEdit}
              onDragStart={() => setDragId(stop.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (!dragId || dragId === stop.id) return;
                const ordered = stops.map((item) => item.id);
                const from = ordered.indexOf(dragId);
                const to = ordered.indexOf(stop.id);
                if (from < 0 || to < 0) return;
                ordered.splice(from, 1);
                ordered.splice(to, 0, dragId);
                setDragId(null);
                commitOrder(ordered);
              }}
              className="rounded-2xl border border-line bg-card p-3"
            >
              {index > 0 ? (
                <p className="mb-2 text-xs text-muted">
                  {minutes} min {modeLabel(mode, estimated)}
                </p>
              ) : day.baseName ? (
                <p className="mb-2 text-xs text-muted">Leave {day.baseName}</p>
              ) : null}
              <div className="flex items-start justify-between gap-2">
                <button type="button" className="min-h-11 text-left" onClick={() => onSelect(place.id)}>
                  <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full text-xs font-semibold text-white" style={{ background: dayStyle(Math.max(0, snapshot.days.findIndex((item) => item.id === day.id) === -1 ? 0 : [...snapshot.days].sort((a, b) => a.dayNumber - b.dayNumber).findIndex((item) => item.id === day.id))).color }}>
                    {index + 1}
                  </span>
                  <span className="font-medium">{place.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {stop.timeLabel || plan?.plannedStart || "Time open"}
                    {place.visited ? " · visited" : ""}
                    {stop.locked ? " · locked" : ""}
                  </span>
                </button>
                {canEdit ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    <IconButton label="Move up" disabled={pending || index === 0} onClick={() => move(stop, -1)}>
                      Up
                    </IconButton>
                    <IconButton label="Move down" disabled={pending || index === stops.length - 1} onClick={() => move(stop, 1)}>
                      Down
                    </IconButton>
                    <IconButton label="Swap stop" disabled={pending} onClick={() => onCommit(swapStopAction(snapshot.map.id, stop.id))}>
                      Swap
                    </IconButton>
                    <IconButton
                      label={stop.locked ? "Unlock stop" : "Lock stop"}
                      disabled={pending}
                      onClick={() => onCommit(updateStopPlanAction(snapshot.map.id, stop.id, { locked: !stop.locked }))}
                    >
                      {stop.locked ? "Unlock" : "Lock"}
                    </IconButton>
                    <IconButton
                      label="Remove stop"
                      disabled={pending}
                      onClick={() => {
                        if (stop.locked && !window.confirm("This stop is locked. Remove it anyway?")) return;
                        onCommit(removeStopAction(snapshot.map.id, stop.id));
                      }}
                    >
                      Remove
                    </IconButton>
                  </div>
                ) : null}
              </div>
              {warning ? <p className="mt-1 text-xs text-[#C8452D]">{warning}</p> : null}
              {canEdit && snapshot.days.length > 1 ? (
                <label className="mt-2 block text-xs text-muted">
                  Move to day
                  <select
                    className={`${controlClass} mt-1`}
                    value={day.id}
                    onChange={(event) => {
                      const target = event.target.value;
                      if (target === day.id) return;
                      const duplicate = snapshot.stops.some((item) => item.dayId === target && item.placeId === stop.placeId);
                      const confirmed = !duplicate || window.confirm("That place is already on that day. Move it anyway?");
                      if (!confirmed) return;
                      if (stop.locked && !window.confirm("This stop is locked. Move it anyway?")) return;
                      onCommit(moveStopToDayAction(snapshot.map.id, stop.id, target, duplicate));
                    }}
                  >
                    {snapshot.days
                      .slice()
                      .sort((a, b) => a.dayNumber - b.dayNumber)
                      .map((item, itemIndex) => (
                        <option key={item.id} value={item.id}>
                          Day {itemIndex + 1}
                          {item.date ? ` · ${shortDate(item.date)}` : ""}
                        </option>
                      ))}
                  </select>
                </label>
              ) : null}
            </li>
          );
        })}
      </ol>
      {canEdit ? (
        <div className="flex gap-2">
          <select className={controlClass} value={adding} onChange={(event) => setAdding(event.target.value)}>
            <option value="">Add a saved place</option>
            {snapshot.places.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
          <Button
            variant="solid"
            className="min-h-11"
            disabled={pending || !adding}
            onClick={() => {
              const duplicate = stops.some((stop) => stop.placeId === adding);
              const confirmed = !duplicate || window.confirm("That place is already on this day. Add it again?");
              if (!confirmed) return;
              onCommit(
                addStopAction(snapshot.map.id, { dayId, placeId: adding, confirmDuplicate: duplicate }).then(async (result) => {
                  if (result.ok) {
                    setAdding("");
                    await refreshLegsAction(snapshot.map.id, dayId);
                  }
                  return result;
                }),
              );
            }}
          >
            Add
          </Button>
        </div>
      ) : null}
      <p className="text-xs text-muted">Drag a stop to reorder, or use Up and Down. A time you typed stays where it is. Travel times update after each change.</p>
    </div>
  );
}

function ProposalCard({
  snapshot,
  pending,
  canEdit,
  onCommit,
}: {
  snapshot: AtlasSnapshot;
  pending: boolean;
  canEdit: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
}) {
  const proposal = snapshot.pendingProposal;
  if (!proposal) return null;
  const places = new Map(snapshot.places.map((place) => [place.id, place]));
  const swap = proposal.result.swap;
  return (
    <section className="space-y-3 rounded-2xl border border-[#1F4E8C] bg-paper p-3" data-plan-proposal>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#1F4E8C]">Proposal</p>
        <h3 className="font-serif text-xl">{proposal.result.summary}</h3>
        {proposal.result.notices.map((notice) => (
          <p key={notice} className="text-sm text-muted">
            {notice}
          </p>
        ))}
      </div>
      {swap ? (
        <ul className="space-y-2">
          {swap.alternatives.map((alternative, index) => (
            <li key={`${alternative.placeId ?? alternative.suggestion?.googlePlaceId ?? index}`} className="rounded-xl bg-card p-3">
              <AlternativeRow alternative={alternative} />
              {canEdit ? (
                <button
                  type="button"
                  className="mt-2 inline-flex min-h-11 items-center rounded-full bg-[#1F4E8C] px-4 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={pending}
                  onClick={() => onCommit(acceptProposalAction(snapshot.map.id, proposal.id, index))}
                >
                  Choose
                </button>
              ) : null}
            </li>
          ))}
          {swap.alternatives.length === 0 ? <li className="text-sm text-muted">Nothing nearby fits this slot.</li> : null}
        </ul>
      ) : (
        <ul className="space-y-3">
          {proposal.result.days.map((day) => (
            <li key={day.dayId}>
              <p className="text-sm font-medium">
                Day {day.dayNumber}
                {day.note ? ` · ${day.note}` : ""}
              </p>
              <ol className="mt-1 space-y-1 text-sm">
                {day.stops.map((stop, index) => (
                  <li key={`${stop.placeId ?? stop.suggestion?.googlePlaceId ?? index}`}>
                    {index + 1}. {stop.name}
                    {stop.plannedStart ? ` · ${stop.plannedStart}` : ""}
                    {stop.locked ? " · Locked" : ""}
                    {stop.suggested ? " · Suggested" : ""}
                    {stop.sourceBadge ? ` · ${stop.sourceBadge}` : ""}
                    {stop.verdictWarnings && stop.verdictWarnings.length > 0 ? (
                      <span className="block text-xs text-muted">{stop.verdictWarnings.join(" · ")}</span>
                    ) : null}
                  </li>
                ))}
              </ol>
              {day.removedPlaceIds.length > 0 ? (
                <p className="text-xs text-muted">
                  Would leave off: {day.removedPlaceIds.map((id) => places.get(id)?.name ?? "a place").join(", ")}
                </p>
              ) : null}
            </li>
          ))}
          {proposal.result.unplaced.map((item) => (
            <li key={item.placeId} className="text-sm text-[#C8452D]">
              {item.name}: {item.reason}
            </li>
          ))}
        </ul>
      )}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          {swap ? null : (
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-full bg-[#E54877] px-4 text-sm font-semibold text-white disabled:opacity-50"
              disabled={pending}
              onClick={() => onCommit(acceptProposalAction(snapshot.map.id, proposal.id))}
            >
              Accept
            </button>
          )}
          <button
            type="button"
            className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-50"
            disabled={pending}
            onClick={() => onCommit(discardProposalAction(snapshot.map.id, proposal.id))}
          >
            Discard
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted">This proposal is waiting for someone who can edit the trip.</p>
      )}
    </section>
  );
}

function AlternativeRow({ alternative }: { alternative: SwapAlternative }) {
  return (
    <div>
      <p className="font-medium">
        {alternative.name}
        {alternative.suggested ? " · Suggested" : ""}
      </p>
      <p className="text-xs text-muted">
        {alternative.reason}
        {alternative.sourceBadge ? ` · ${alternative.sourceBadge}` : ""}
      </p>
      {alternative.verdictWarnings && alternative.verdictWarnings.length > 0 ? (
        <p className="text-xs text-muted">{alternative.verdictWarnings.join(" · ")}</p>
      ) : null}
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button type="button" aria-label={label} disabled={disabled} className="min-h-11 rounded-full px-2 text-xs font-semibold text-[#1F4E8C] disabled:opacity-40" onClick={onClick}>
      {children}
    </button>
  );
}

function legFor(
  snapshot: AtlasSnapshot,
  day: AtlasSnapshot["days"][number],
  stops: ItineraryStopRecord[],
  places: Map<string, PlaceRecord>,
  index: number,
) {
  const place = places.get(stops[index]?.placeId ?? "");
  if (!place || index === 0 && (day.baseLat == null || day.baseLng == null)) return null;
  const previousPlace = index > 0 ? places.get(stops[index - 1].placeId) : null;
  const origin = previousPlace
    ? { id: previousPlace.id, lat: previousPlace.lat, lng: previousPlace.lng }
    : day.baseLat != null && day.baseLng != null
      ? { id: day.basePlaceId, lat: day.baseLat, lng: day.baseLng }
      : null;
  if (!origin) return null;
  const mode = stops[index].travelMode;
  const hit = snapshot.legs.find(
    (leg) =>
      leg.originKey === pointKey(origin.id, origin.lat, origin.lng) &&
      leg.destKey === pointKey(place.id, place.lat, place.lng) &&
      (!mode || leg.travelMode === mode),
  );
  if (!hit && stops[index].travelFromPrevMin == null) return null;
  return {
    minutes: hit ? Math.max(1, Math.round(hit.durationS / 60)) : stops[index].travelFromPrevMin ?? 0,
    mode: hit?.travelMode ?? stops[index].travelMode ?? "walking",
    estimated: hit ? hit.source === "estimate" : true,
  };
}

function shortDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}
