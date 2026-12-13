import { authorizationServerMetadata } from "@/lib/auth/oauth";
import { oauthJson, oauthOptions } from "@/lib/auth/oauth-http";

export function GET() {
  return oauthJson(authorizationServerMetadata());
}

export function OPTIONS() {
  return oauthOptions();
}
