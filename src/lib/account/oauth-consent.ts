import "server-only";

import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { getAuth } from "../auth/config";
import { WRITE_SCOPE } from "../auth/oauth-scopes";
import { oauthClientName } from "../data/api-tokens";
import { audit, authorizeAccountAction, type AccountActionError, type AccountActionWarning } from "./token-actions";

/**
 * The OAuth consent page's decision (MCP access spec §3.4): "*Claude* wants to
 * access MakerLab as *you*", Allow or Deny, with read-only as an option.
 *
 * The OAuth provider (`@better-auth/mcp`, better-auth 1.7) sends an
 * authorization that needs consent to the consent page with the whole
 * authorization request in the query string, signed with `AUTH_SECRET`
 * (`sig`, with an expiry). No code exists yet: the provider issues one only
 * when consent is given, to whoever's session gives it. This module is the
 * server side of the page's buttons:
 *
 * 1. **Gate** — signed in, rate-limited (`authorizeAccountAction`).
 * 2. **Verify** — the signature and expiry, the client (registered, enabled)
 *    and its redirect URI, all from the signed query, so the page never shows
 *    a client or a redirect host somebody edited into the address bar.
 * 3. **Read-only** — when chosen, every requested scope except `write` is
 *    accepted, so every token the grant issues lacks it and `resolveMcpCaller`
 *    withholds write tools. A grant never carries more than the role; this
 *    only ever narrows it.
 * 4. **Finish** through the provider (`auth.api.oauth2Consent`, in process —
 *    the HTTP endpoint is refused by the auth route), and audit an accepted
 *    grant as `token.created` with `detail.kind: "oauth"`.
 *
 * The grant is the deciding person's own: the provider issues the code for
 * the session that calls it. A consent link opened by somebody else can only
 * ever connect *their* account, and the page names the redirect host for
 * exactly that reason.
 */

export type ConsentResult =
  | { ok: true; redirectURI: string; warning?: AccountActionWarning }
  | { ok: false; error: AccountActionError | "expired" };

/** What the consent page shows about a pending authorization. */
export interface PendingConsent {
  clientId: string;
  /** The host the code goes to on Allow — what tells a real client from an impostor. */
  redirectHost: string;
  /** Scopes the client asked for. */
  scopes: string[];
  /** False when the client never asked for `write`: the grant can only be read-only. */
  canWrite: boolean;
}

/** Longest signed query accepted; a real one is well under 2 KB. */
const OAUTH_QUERY_MAX = 4000;

/**
 * The pending authorization `oauthQuery` describes, when its signature holds,
 * it has not expired and its client is registered and enabled. The client and
 * the redirect host come from the signed query (which the provider built only
 * after checking the redirect URI against the client's registration) and the
 * client's own row, never from anything unsigned.
 */
export async function pendingConsentFor(oauthQuery: string, userId: string | null): Promise<PendingConsent | null> {
  if (!userId || typeof oauthQuery !== "string" || !oauthQuery || oauthQuery.length > OAUTH_QUERY_MAX) return null;
  const auth = await getAuth();
  if (!auth) return null;
  try {
    const context = await auth.$context;
    if (!(await verifyOAuthQueryParams(oauthQuery, context.secret))) return null;
    const query = new URLSearchParams(oauthQuery);
    const clientId = query.get("client_id") ?? "";
    const redirectURI = query.get("redirect_uri") ?? "";
    if (!clientId || !redirectURI) return null;
    const client = (await context.adapter.findOne({
      model: "oauthClient",
      where: [{ field: "clientId", value: clientId }],
    })) as { disabled?: boolean | null; redirectUris?: string[] | null } | null;
    if (!client || client.disabled || !(client.redirectUris ?? []).includes(redirectURI)) return null;
    const scopes = (query.get("scope") ?? "").split(" ").filter(Boolean);
    return { clientId, redirectHost: new URL(redirectURI).host, scopes, canWrite: scopes.includes(WRITE_SCOPE) };
  } catch {
    return null;
  }
}

export async function decideConsent(
  input: { oauthQuery: string; accept: boolean; readOnly: boolean },
  requestHeaders: Headers
): Promise<ConsentResult> {
  const gate = await authorizeAccountAction();
  if (!gate.ok) return gate;

  const pending = await pendingConsentFor(input?.oauthQuery, gate.identity.userId);
  if (!pending) return { ok: false, error: "expired" };

  const auth = await getAuth();
  if (!auth) return { ok: false, error: "failed" };

  const accept = Boolean(input.accept);
  const readOnly = !pending.canWrite || Boolean(input.readOnly);
  let scope: string | undefined;
  if (accept && pending.canWrite && readOnly) {
    const narrowed = pending.scopes.filter((s) => s !== WRITE_SCOPE);
    // A client that asked for nothing but `write` has nothing left to grant.
    if (narrowed.length === 0) return { ok: false, error: "failed" };
    scope = narrowed.join(" ");
  }

  try {
    const result = (await auth.api.oauth2Consent({
      body: { accept, oauth_query: input.oauthQuery, ...(scope ? { scope } : {}) },
      headers: requestHeaders,
    })) as { url?: string } | null;
    if (!result?.url) return { ok: false, error: "failed" };

    if (!accept) return { ok: true, redirectURI: result.url };

    const name = (await oauthClientName(pending.clientId).catch(() => null)) ?? null;
    const warning = await audit(gate.identity.userId, "token.created", "oauth_client", pending.clientId, {
      kind: "oauth",
      name,
      readOnly,
    });
    return { ok: true, redirectURI: result.url, ...(warning ? { warning } : {}) };
  } catch (err) {
    console.error("[oauth] consent failed", err instanceof Error ? err.message : "unknown error");
    return { ok: false, error: "failed" };
  }
}
