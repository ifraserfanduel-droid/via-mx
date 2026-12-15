"use client";

import { ViaIcon } from "@/components/icons/icon";
import { SourceVerdictBlock } from "@/components/atlas/source-verdict";
import type { PlaceSourceRecord, PlanSettings } from "@/lib/domain/types";
import { sourceChip } from "@/lib/sources/present";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

export function SourceChips({
  sources,
  publicMap = false,
  verdicts = [],
  settings,
  showVerdicts = false,
  onAskRefresh,
}: {
  sources: PlaceSourceRecord[];
  publicMap?: boolean;
  verdicts?: SourceVerdictRecord[];
  settings?: PlanSettings | null;
  showVerdicts?: boolean;
  onAskRefresh?: (prompt: string) => void;
}) {
  if (sources.length === 0) return null;
  const current = new Map<string, SourceVerdictRecord>();
  for (const verdict of [...verdicts].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))) {
    if (!current.has(verdict.sourceId)) current.set(verdict.sourceId, verdict);
  }
  return (
    <ul className={showVerdicts ? "space-y-3" : "flex flex-wrap gap-2"}>
      {sources.map((source) => {
        const chip = sourceChip(source);
        const className = "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-paper-2 px-3 text-sm text-ink";
        const title = publicMap ? chip.label : chip.detail ?? chip.label;
        const inner = (
          <>
            <ViaIcon name={chip.icon} size={16} />
            <span>{chip.label}</span>
          </>
        );
        const chipNode = chip.href ? (
          <a href={chip.href} target="_blank" rel="noreferrer" className={className} title={title}>
            {inner}
          </a>
        ) : (
          <span className={className} title={title}>
            {inner}
          </span>
        );
        if (!showVerdicts || publicMap) {
          return <li key={chip.id}>{chipNode}</li>;
        }
        return (
          <li key={chip.id}>
            {chipNode}
            <SourceVerdictBlock
              source={source}
              verdict={current.get(source.id) ?? null}
              settings={settings}
              onAskRefresh={onAskRefresh}
            />
          </li>
        );
      })}
    </ul>
  );
}
