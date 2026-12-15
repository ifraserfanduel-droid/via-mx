"use client";

import { ViaIcon } from "@/components/icons/icon";
import type { PlaceSourceRecord } from "@/lib/domain/types";
import { sourceChip } from "@/lib/sources/present";

export function SourceChips({
  sources,
  publicMap = false,
}: {
  sources: PlaceSourceRecord[];
  publicMap?: boolean;
}) {
  if (sources.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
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
        return (
          <li key={chip.id}>
            {chip.href ? (
              <a href={chip.href} target="_blank" rel="noreferrer" className={className} title={title}>
                {inner}
              </a>
            ) : (
              <span className={className} title={title}>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
