import { AUTH_BASE_PATH, getAuth } from "../../../../lib/auth/config";
import { anonymousIdentity } from "../../../../lib/auth/identity";
import { checkRateLimit } from "../../../../lib/rate-limit";
import { DISCOVERY_HEADERS } from "../../../../lib/mcp/discovery";

/**
 * `GET /.well-known/openid-configuration[/api/auth]` — OpenID Connect
 * discovery for MCP clients (MCP access spec §3.4; MCP authorization spec
 * 2026-07-28 §"Authorization Server Metadata Discovery").
 *
 * An MCP client that finds no RFC 8414 document tries OpenID Connect
 * discovery next, at both the path-inserted and the path-appended location.
 * The provider answers the path-appended one (`/api/auth/.well-known/…`)
 * through the auth route; this serves the other two, so a client finds the
 * same metadata whichever it tries first. With sign-in not configured there
 * is no provider, and the answer is 404.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ issuer?: string[] }> }
): Promise<Response> {
  const { issuer } = await params;
  const path = issuer?.length ? `/${issuer.join("/")}` : "";
  if (path !== "" && path.replace(/\/+$/, "") !== AUTH_BASE_PATH) {
    return Response.json({ error: "Not an OpenID provider." }, { status: 404, headers: DISCOVERY_HEADERS });
  }
  const limit = await checkRateLimit("auth", await anonymousIdentity(req));
  if (!limit.allowed) {
    return Response.json({ error: "Too many requests." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  const auth = await getAuth();
  if (!auth) return Response.json({ error: "Sign-in is not configured." }, { status: 404, headers: DISCOVERY_HEADERS });
  const metadata = await auth.api.getOpenIdConfig();
  if (!metadata) return Response.json({ error: "Sign-in is not configured." }, { status: 404, headers: DISCOVERY_HEADERS });
  return Response.json(metadata, { headers: DISCOVERY_HEADERS });
}
