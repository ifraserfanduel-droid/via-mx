import type { PreferredAi } from "@via-mx/shared/domain/types";

import type { SetupStep } from "@/lib/ai/page-assistant";

export type SetupOutcome = "open" | "connected" | "skipped" | "switched" | "closed" | "error";

/** One try at connecting an AI. Holds how far it got, never anything typed or shown on the page. */
export interface SetupAttempt {
  id: string;
  provider: PreferredAi;
  guided: boolean;
  furthest: number;
  hadError: boolean;
  outcome: SetupOutcome;
}

export interface SetupState {
  /** Changes each time Ask AI is opened. Null while it is closed. */
  visit: object | null;
  /** The AI on screen, or null on the Via-MX tab. */
  provider: PreferredAi | null;
  /** Null until Via-MX knows whether this AI is connected. */
  connected: boolean | null;
  guided: boolean;
  skipped: boolean;
  step: SetupStep | undefined;
  failed: boolean;
}

const CONNECTED = 6;
const FURTHEST: Partial<Record<SetupStep, number>> = { login: 1, email: 2, go: 3, add: 4, form: 4, check: 4, finish: 5 };

type Tracked = SetupAttempt & { failing: boolean; signedOut: boolean };

/**
 * A page that is still loading can look like a later step until its sign-in screen appears.
 * The first sign-in screen therefore replaces whatever was seen before it.
 */
function furthestStep(attempt: Tracked, step: SetupStep | undefined): number {
  const reached = (step && FURTHEST[step]) ?? 0;
  const signingIn = step === "login" || step === "email";
  return signingIn && !attempt.signedOut ? reached : Math.max(attempt.furthest, reached);
}

function sent({ id, provider, guided, furthest, hadError, outcome }: Tracked): SetupAttempt {
  return { id, provider, guided, furthest, hadError, outcome };
}

/** Follows each attempt and reports it whenever something about it changes. */
export function createSetupTracker(report: (attempt: SetupAttempt) => void, newId: () => string) {
  let visit: object | null = null;
  let attempts: Partial<Record<PreferredAi, Tracked>> = {};

  function change(attempt: Tracked, next: Partial<Tracked>) {
    const was = sent(attempt);
    Object.assign(attempt, next);
    const now = sent(attempt);
    if (JSON.stringify(was) !== JSON.stringify(now)) report(now);
  }

  function endAll() {
    for (const attempt of Object.values(attempts)) {
      if (attempt.outcome === "open") change(attempt, { outcome: attempt.failing ? "error" : "closed" });
    }
    attempts = {};
  }

  return {
    update(state: SetupState) {
      if (state.visit !== visit) {
        endAll();
        visit = state.visit;
        // What is on screen still belongs to the previous visit until the next update.
        return;
      }
      const { provider } = state;
      if (!visit || !provider || provider === "gemini" || state.connected === null) return;

      for (const other of Object.values(attempts)) {
        if (other.provider !== provider && other.outcome === "open") change(other, { outcome: "switched" });
      }

      const current = attempts[provider];
      if (state.connected) {
        if (current && current.outcome !== "connected") change(current, { furthest: CONNECTED, outcome: "connected" });
        return;
      }
      // Connecting again after it already worked is a new attempt.
      let attempt = current?.outcome === "connected" ? undefined : current;
      if (!attempt) {
        attempt = { id: newId(), provider, guided: false, furthest: 0, hadError: false, outcome: "open", failing: false, signedOut: false };
        attempts[provider] = attempt;
        report(sent(attempt));
      }
      change(attempt, {
        guided: attempt.guided || state.guided,
        furthest: furthestStep(attempt, state.step),
        signedOut: attempt.signedOut || state.step === "login" || state.step === "email",
        hadError: attempt.hadError || state.failed,
        failing: state.failed,
        outcome: state.skipped ? "skipped" : "open",
      });
    },
    end: endAll,
  };
}
