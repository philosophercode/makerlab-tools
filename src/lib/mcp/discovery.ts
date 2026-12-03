import "server-only";

import { AUTH_BASE_PATH, authBaseUrl } from "../auth/config";
import { OAUTH_SCOPES } from "../auth/oauth-scopes";
import { siteConfig } from "../site-config";

/**
 * OAuth discovery for the MCP endpoints (MCP access spec §3.4; RFC 9728).
 *
 * Each MCP URL is a protected resource with its own metadata document, at
 * `/.well-known/oauth-protected-resource<path>`. Both name this deployment's
 * Better Auth base URL (`<origin>/api/auth`) as the authorization server — the
 * `@better-auth/mcp` provider — whose metadata
 * `/.well-known/oauth-authorization-server/api/auth` serves.
 */

/** The MCP paths that are protected resources. */
const MCP_RESOURCE_PATHS = ["/api/mcp", "/api/mcp/signed-in"] as const;

/** CORS for the discovery documents: a browser-based client reads them cross-origin. */
export const DISCOVERY_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
  "Cache-Control": "public, max-age=300",
};

export interface ProtectedResourceMetadata {
  resource: string;
  resource_name: string;
  authorization_servers: string[];
  bearer_methods_supported: string[];
  scopes_supported: string[];
}

/** The metadata for `path`, or null when it is not one of ours. */
export function protectedResourceMetadata(path: string): ProtectedResourceMetadata | null {
  const normalized = path.replace(/\/+$/, "") || "/api/mcp/signed-in";
  if (!(MCP_RESOURCE_PATHS as readonly string[]).includes(normalized)) return null;
  const origin = authBaseUrl();
  return {
    resource: `${origin}${normalized}`,
    resource_name: siteConfig.name,
    // The OAuth provider's issuer (RFC 8414): the Better Auth base URL.
    authorization_servers: [`${origin}${AUTH_BASE_PATH}`],
    bearer_methods_supported: ["header"],
    scopes_supported: OAUTH_SCOPES,
  };
}
