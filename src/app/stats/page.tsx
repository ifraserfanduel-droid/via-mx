import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getActor } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Stats · Via-MX", robots: { index: false, follow: false } };

const STEPS = ["Opened", "Signing in", "Waiting for the email code", "Signed in", "Adding Via-MX", "Allowing access", "Connected"];
const ENDINGS: Record<string, string> = {
  open: "Left the app",
  connected: "Connected",
  skipped: "Skipped",
  switched: "Tried another AI",
  closed: "Closed it",
  error: "Error",
};
const AI_NAMES: Record<string, string> = { claude: "Claude", chatgpt: "ChatGPT", grok: "Grok" };
const SETUP_STEPS: [event: string, label: string][] = [
  ["app_opened", "Opened the app"],
  ["setup_no_location", "Location not found in setup"],
  ["setup_step_2", "Reached food and drink"],
  ["setup_step_3", "Reached trip style"],
  ["setup_step_4", "Reached who's coming"],
  ["setup_finished", "Finished setup"],
  ["ask_ai_opened", "Opened Ask AI"],
  ["post_shared", "Saved a place from a post"],
];

interface Attempt {
  started_at: string;
  provider: string;
  platform: string;
  app_version: string;
  first_setup: boolean;
  furthest: number;
  had_error: boolean;
  outcome: string;
  saved_place: boolean;
  person: number;
}

interface Summary {
  people: number;
  newThisWeek: number;
  openedThisWeek: number;
  finishedSetup: number;
  withMap: number;
  triedAi: number;
  withAi: number;
  withPlace: number;
  steps: Record<string, number>;
  attempts: Attempt[];
}

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });

/** Only the account named in STATS_OWNER_ID can open this. Everyone else gets "not found". */
export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-paper" />}>
      <Stats />
    </Suspense>
  );
}

async function Stats() {
  const owner = process.env.STATS_OWNER_ID;
  const actor = await getActor();
  if (!owner || actor?.userId !== owner) notFound();

  const { data, error } = await createAdminClient().rpc("usage_summary", { p_owner: owner });
  if (error) throw new Error("Could not load the stats.");
  const stats = data as Summary;

  const stopped = new Map<number, number>();
  for (const attempt of stats.attempts) {
    if (attempt.outcome !== "connected") stopped.set(attempt.furthest, (stopped.get(attempt.furthest) ?? 0) + 1);
  }
  const people: [string, number][] = [
    ["Signed up", stats.people],
    ["Finished setup", stats.finishedSetup],
    ["Have a map", stats.withMap],
    ["Tried to connect an AI", stats.triedAi],
    ["Have an AI connected", stats.withAi],
    ["Have saved a place", stats.withPlace],
  ];

  return (
    <main className="min-h-dvh bg-paper px-5 py-10" style={{ fontFamily: "system-ui, sans-serif" }}>
      <div className="mx-auto max-w-2xl space-y-8">
        <header>
          <h1 className="font-serif text-3xl tracking-tight">Via-MX stats</h1>
          <p className="mt-1 text-sm text-muted">
            {stats.newThisWeek} new and {stats.openedThisWeek} active in the last 7 days. Leaves out you, test accounts
            and likely Google testers.
          </p>
        </header>

        <Section title="People">
          {people.map(([label, count]) => (
            <Bar key={label} label={label} count={count} total={stats.people} />
          ))}
        </Section>

        <Section title="Connecting an AI: where people stopped">
          {stats.attempts.length === 0 ? <p className="text-sm text-muted">No attempts yet.</p> : null}
          {STEPS.slice(0, -1).map((label, step) =>
            stopped.has(step) ? (
              <Bar key={label} label={label} count={stopped.get(step) ?? 0} total={stats.attempts.length} />
            ) : null,
          )}
        </Section>

        <Section title="Latest attempts">
          <ul className="space-y-3">
            {stats.attempts.map((attempt) => (
              <li key={`${attempt.person}-${attempt.started_at}`} className="rounded-2xl bg-card p-4 text-sm">
                <p className="font-medium">
                  {AI_NAMES[attempt.provider]}: {ENDINGS[attempt.outcome]}
                  {attempt.saved_place ? ", then saved a place" : ""}
                </p>
                <p className="mt-1 text-muted">
                  Got to: {STEPS[attempt.furthest]}
                  {attempt.had_error ? " · a page failed to load" : ""}
                </p>
                <p className="mt-1 text-muted">
                  Person {attempt.person} · {attempt.first_setup ? "first setup · " : ""}
                  {attempt.platform === "ios" ? "iPhone" : "Android"} {attempt.app_version} ·{" "}
                  {when.format(new Date(attempt.started_at))}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="People reaching each step, last 30 days">
          {SETUP_STEPS.map(([event, label]) => (
            <Bar key={event} label={label} count={stats.steps[event] ?? 0} total={stats.steps.app_opened ?? 0} />
          ))}
        </Section>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-serif text-xl tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Bar({ label, count, total }: { label: string; count: number; total: number }) {
  const width = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between gap-4 text-sm">
        <span>{label}</span>
        <span className="font-medium tabular-nums">{count}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-card" aria-hidden>
        <div className="h-2 rounded-full bg-accent" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
