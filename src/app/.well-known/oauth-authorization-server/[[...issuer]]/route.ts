import { AUTH_BASE_PATH, getAuth } from "../../../../lib/auth/config";
import { anonymousIdentity } from "../../../../lib/auth/identity";
import { checkRateLimit } from "../../../../lib/rate-limit";
import { DISCOVERY_HEADERS } from "../../../../lib/mcp/discovery";

/**
 * `GET /.well-known/oauth-authorization-server[/api/auth]` — OAuth
 * authorization server metadata (RFC 8414) for MCP clients (MCP access spec
 * §3.4).
 *
 * The document is the OAuth provider's own (`@better-auth/mcp`,
 * `getOAuthServerConfig`): the authorize, token, registration and revocation
 * endpoints under `/api/auth/oauth2`, PKCE with S256. Its issuer is
 * `<origin>/api/auth`, so RFC 8414 puts it at
 * `/.well-known/oauth-authorization-server/api/auth`; the bare path answers
 * too, for clients that only look at the origin. (The provider itself also
 * answers at `/api/auth/.well-known/…` through the auth route.) With sign-in
 * not configured there is no authorization server, and the answer is 404.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ issuer?: string[] }> }
): Promise<Response> {
  const { issuer } = await params;
  const path = issuer?.length ? `/${issuer.join("/")}` : "";
  if (path !== "" && path.replace(/\/+$/, "") !== AUTH_BASE_PATH) {
    return Response.json({ error: "Not an authorization server." }, { status: 404, headers: DISCOVERY_HEADERS });
  }
  const limit = await checkRateLimit("auth", await anonymousIdentity(req));
  if (!limit.allowed) {
    return Response.json({ error: "Too many requests." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  const auth = await getAuth();
  if (!auth) return Response.json({ error: "Sign-in is not configured." }, { status: 404, headers: DISCOVERY_HEADERS });
  const metadata = await auth.api.getOAuthServerConfig();
  if (!metadata) return Response.json({ error: "Sign-in is not configured." }, { status: 404, headers: DISCOVERY_HEADERS });
  return Response.json(metadata, { headers: DISCOVERY_HEADERS });
}
