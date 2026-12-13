import { collabStatus, previewInvite } from "@/lib/collab/service";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  try {
    const preview = await previewInvite(token);
    if (!preview) return Response.json({ error: "That invite link is no longer active." }, { status: 404 });
    return Response.json(preview);
  } catch (error) {
    return collabStatus(error);
  }
}
