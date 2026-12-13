import { protectedResourceMetadata } from "@/lib/auth/oauth";
import { oauthJson, oauthOptions } from "@/lib/auth/oauth-http";

export function GET() {
  return oauthJson(protectedResourceMetadata());
}

export function OPTIONS() {
  return oauthOptions();
}
