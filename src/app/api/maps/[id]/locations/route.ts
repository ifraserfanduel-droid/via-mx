import { getActorForRequest } from "@/lib/auth/context";
import { clearLocation, collabStatus, listLocations, saveLocation } from "@/lib/collab/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    return Response.json({ locations: await listLocations(actor, id) });
  } catch (error) {
    return collabStatus(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    lat?: unknown;
    lng?: unknown;
    accuracy_m?: unknown;
    heading?: unknown;
    sharing_until?: unknown;
    status_note?: unknown;
  } | null;
  const lat = typeof body?.lat === "number" ? body.lat : Number.NaN;
  const lng = typeof body?.lng === "number" ? body.lng : Number.NaN;
  try {
    const pin = await saveLocation(actor, id, {
      lat,
      lng,
      accuracyM: typeof body?.accuracy_m === "number" ? body.accuracy_m : null,
      heading: typeof body?.heading === "number" ? body.heading : null,
      sharingUntil: typeof body?.sharing_until === "string" ? body.sharing_until : null,
      statusNote: typeof body?.status_note === "string" ? body.status_note : null,
    });
    return Response.json({ location: pin });
  } catch (error) {
    return collabStatus(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    await clearLocation(actor, id);
    return Response.json({ ok: true });
  } catch (error) {
    return collabStatus(error);
  }
}
