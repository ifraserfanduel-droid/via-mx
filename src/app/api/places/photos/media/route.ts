import { placePhotoResponse } from "@/lib/google/photos";

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name") ?? "";
  return placePhotoResponse(name);
}
