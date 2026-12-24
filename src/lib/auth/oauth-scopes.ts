/**
 * The OAuth scopes MCP clients may ask for (MCP access spec §3.4).
 *
 * `write` is what lets an OAuth grant use write tools. It is inverted from
 * better-auth 1.6, where a read-only grant *added* `read_only`: the 1.7
 * provider's consent endpoint can only narrow the scopes a client asked for,
 * never add one, so "Read-only" on the consent page now means "allow what the
 * client asked for except `write`". A token without `write` gets read tools
 * only, and a client that never asks for it is read-only by construction. A
 * grant never carries more than the person's role either way.
 *
 * `openid`, `profile` and `email` are accepted so that a client asking for
 * them is not refused; nothing reads them.
 *
 * No `"server-only"`: the data layer and tests load it under plain Node.
 */
export const WRITE_SCOPE = "write";

export const OAUTH_SCOPES = ["openid", "profile", "email", "offline_access", WRITE_SCOPE];

/** True when a grant with these scopes may only read. */
export function isReadOnlyGrant(scopes: readonly string[]): boolean {
  return !scopes.includes(WRITE_SCOPE);
}
