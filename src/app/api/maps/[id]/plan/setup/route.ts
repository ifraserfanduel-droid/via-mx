import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { refreshLegs, setupPlan } from "@/lib/domain/service";
import type { PlanSettings } from "@/lib/domain/types";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
      startDate?: string;
      endDate?: string;
      bases?: { date: string; name?: string | null; placeId?: string | null; lat?: number | null; lng?: number | null }[];
      settings?: PlanSettings;
    };
    if (!body.startDate || !body.endDate) {
      return Response.json({ error: "Choose a start date and an end date." }, { status: 400 });
    }
    const result = await setupPlan(actor.repo, actor.userId, id, {
      startDate: body.startDate,
      endDate: body.endDate,
      bases: body.bases,
      settings: body.settings,
    });
    await refreshLegs(actor.repo, actor.userId, id);
    return Response.json(result);
  } catch (error) {
    return planError(error);
  }
}

function planError(error: unknown) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  const status = error instanceof DomainError ? (error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400) : 500;
  return Response.json({ error: message }, { status });
}
