import { redirectBlockedSignIn } from "../../../../lib/auth/blocked-sign-in";
import { AUTH_BASE_PATH, getAuth, hasGoogleEnv } from "../../../../lib/auth/config";
import { anonymousIdentity } from "../../../../lib/auth/identity";
import { allowedEmails } from "../../../../lib/auth/roles";
import { checkRateLimit } from "../../../../lib/rate-limit";

/**
 * `GET|POST /api/auth/*` — the Better Auth handler (data platform design spec
 * §3.4).
 *
 * The route decides nothing. It rate-limits, then hands the request to the
 * configured instance; the domain check, the session row, and the
 * rejected-domain redirect all live in `lib/auth/config.ts`.
 *
 * Two things can be unconfigured, and they are now separate. Without
 * `AUTH_SECRET` there is no instance at all. With a secret but no Google client
 * there *is* one — the E2E suite runs exactly that way, with seeded sessions
 * and no OAuth — but the social sign-in endpoint has nothing to start, so it
 * answers 503 rather than a library error. 503 is what `sign-in-client.ts`
 * reads as "this deployment has no sign-in set up" and renders as such.
 *
 * Either way the deployment still serves the catalogue and the assistant:
 * sign-in unlocks, it does not gate the front door.
 *
 * **The one thing the route does decide is that some plugin HTTP endpoints are
 * not part of the public surface:** the admin plugin's (see
 * {@link isPluginAdminPath}), and every OAuth provider endpoint an MCP client
 * does not need (see {@link isUnexposedOAuthPath}). It also makes every
 * authorization ask for consent (see {@link forceConsent}).
 */

// `runtime` cannot be set when nextConfig.cacheComponents is enabled.
// Default Node.js runtime is used.
export const maxDuration = 15;

const NOT_CONFIGURED = { error: "Sign-in is not configured." };

const ADMIN_NOT_EXPOSED = {
  error: "Account administration is not available over this API. Use /admin/users.",
  code: "admin_api_not_exposed",
};

const OAUTH_ENDPOINT_NOT_EXPOSED = {
  error: "This endpoint is not available over this API. Consent is given on /oauth/consent.",
  code: "oauth_endpoint_not_exposed",
};

async function handle(req: Request): Promise<Response> {
  // Always by IP: the whole point of these endpoints is that the caller has no
  // session yet (Article 4 — limit inbound before any outbound to Google).
  const identity = await anonymousIdentity(req);
  const { allowed, retryAfterSeconds } = await checkRateLimit("auth", identity);
  if (!allowed) {
    return Response.json(
      { error: "Too many requests. Please slow down." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      }
    );
  }

  // Before the instance is even asked for: this refusal does not depend on
  // configuration, and an unconfigured deployment should answer it the same way.
  if (isPluginAdminPath(req)) {
    return Response.json(ADMIN_NOT_EXPOSED, { status: 403 });
  }
  if (isUnexposedOAuthPath(req)) {
    return Response.json(OAUTH_ENDPOINT_NOT_EXPOSED, { status: 403 });
  }

  const consentRedirect = forceConsent(req);
  if (consentRedirect) return consentRedirect;

  const auth = await getAuth();
  if (!auth) return Response.json(NOT_CONFIGURED, { status: 503 });
  if (isSocialSignIn(req) && !hasGoogleEnv()) {
    return Response.json(NOT_CONFIGURED, { status: 503 });
  }

  // A blocked address (auth spec amendment 2026-09-25), or one outside the
  // domain (amendment 2026-10-07), comes back from the OAuth callback as Better
  // Auth's generic error redirect; it is sent to the page that says why instead.
  // With no named exceptions the provider sends `hd`, and its own claim check
  // is where a personal account is refused (`config.ts`).
  return redirectBlockedSignIn(await auth.handler(req), {
    hostedDomainOnly: allowedEmails().length === 0,
  });
}

/**
 * Every MCP OAuth authorization asks the person first (MCP access spec §3.4).
 *
 * The OAuth provider skips its consent page when the person already has a
 * consent row covering the requested scopes (it records one on every Allow).
 * Registration is open (dynamic client registration is how claude.ai and
 * ChatGPT connect), so without this a page could send a signed-in person's
 * browser through `/oauth2/authorize` for a client they once allowed, to a
 * redirect URI that client registered, and come away with a fresh grant they
 * never saw — including one wider than the read-only grant they chose. So an
 * authorization request whose `prompt` is not exactly `consent` is sent back
 * to itself with `prompt=consent` — one redirect, before the provider sees it.
 * With `consent` in the prompt the provider always shows the page.
 *
 * **Exactly, not "contains"** (security fix 2026-10-05, kept for 1.7): every
 * other value, and every repeat, is replaced rather than added to, so `none`
 * cannot turn the consent page into an error redirect a page could probe with,
 * and `login` cannot stack a second prompt on it.
 */
function forceConsent(req: Request): Response | null {
  if (req.method !== "GET") return null;
  if (normalizedPath(req).replace(/\/+$/, "") !== `${AUTH_BASE_PATH}/oauth2/authorize`) return null;
  const url = new URL(req.url);
  const prompt = url.searchParams.getAll("prompt");
  if (prompt.length === 1 && prompt[0] === "consent") return null;
  url.searchParams.delete("prompt");
  url.searchParams.set("prompt", "consent");
  return Response.redirect(url.toString(), 302);
}

/**
 * The OAuth provider endpoints an MCP client uses, by method. Everything else
 * the provider mounts under `/oauth2/` is refused over HTTP (better-auth 1.7
 * upgrade, extending the security audit of 2026-10-23):
 *
 * - **`/oauth2/consent`** (and `/oauth2/continue`) would finish an
 *   authorization without the read-only choice or the `token.created` audit.
 *   Consent is given on `/oauth/consent`, whose server action
 *   (`decideConsent`) calls `auth.api.oauth2Consent` in process.
 * - **`POST /oauth2/authorize`** would carry its `prompt` in a body that
 *   {@link forceConsent} does not rewrite, so a page could skip the consent
 *   page for a client somebody allowed before.
 * - The client and consent CRUD (`create-client`, `update-client`,
 *   `delete-client`, `get-clients`, `rotate-secret`, `update-consent`, …)
 *   would let any signed-in browser register a client with `skip_consent`, or
 *   rewrite a grant, with no audit. "Connected apps" on `/account/tokens` is
 *   the only way to change a grant (`revokeConnectedApp`).
 * - `introspect`, `userinfo`, `end-session` and the rest serve OIDC relying
 *   parties and resource servers; MCP clients use none of them, and the MCP
 *   route resolves tokens itself (`findOAuthAccessToken`).
 */
const EXPOSED_OAUTH_ENDPOINTS: Readonly<Record<string, readonly string[]>> = {
  authorize: ["GET"],
  token: ["POST"],
  register: ["POST"],
  revoke: ["POST"],
};

/** True for anything under `/oauth2/` that is not in {@link EXPOSED_OAUTH_ENDPOINTS}. Decoded and lower-cased, like {@link isPluginAdminPath}. */
function isUnexposedOAuthPath(req: Request): boolean {
  const path = normalizedPath(req).replace(/\/+$/, "");
  const prefix = `${AUTH_BASE_PATH}/oauth2`;
  if (path !== prefix && !path.startsWith(`${prefix}/`)) return false;
  const endpoint = path.slice(prefix.length + 1);
  const methods = Object.hasOwn(EXPOSED_OAUTH_ENDPOINTS, endpoint) ? EXPOSED_OAUTH_ENDPOINTS[endpoint] : undefined;
  return !methods || !methods.includes(req.method.toUpperCase());
}

/** True for `POST /api/auth/sign-in/social`, the one endpoint Google gates. */
function isSocialSignIn(req: Request): boolean {
  return normalizedPath(req) === `${AUTH_BASE_PATH}/sign-in/social`;
}

/**
 * True for anything the admin plugin mounts — `/api/auth/admin/set-role`,
 * `/admin/ban-user`, `/admin/update-user`, and the rest.
 *
 * **Those endpoints are a second, weaker way to do everything `/admin/users`
 * does.** The plugin authorizes them against the *stored* `user.role` and
 * nothing else: no audit event is written (`recordAuditEvent` has exactly two
 * call sites, both in `app/admin/users/actions.ts`), the super-admin floor is
 * not consulted, the "last super admin" guard does not exist, and they are
 * outside `ADMIN_ACTION_TIER`. A director's session cookie — borrowed laptop,
 * XSS, an exfiltrated cookie — would therefore be able to change roles from the
 * browser console leaving no trace in `audit_events`, which is the one hole an
 * audit trail must not have (spec §4.11).
 *
 * So the app does not expose them. v5 calls `auth.api.setRole` / `banUser` /
 * `unbanUser` **in process**, from the server actions that carry the guarantees;
 * `auth.api.*` never travels through this handler, so refusing the HTTP paths
 * costs the application nothing. Nothing in the app or the E2E suite calls
 * `/api/auth/admin/*` — there is no Better Auth *client* in the codebase at all.
 *
 * 403 rather than 404 on purpose (Article 4): the endpoint is real and the
 * caller is told why it will not answer, instead of being told a comfortable
 * lie about what exists.
 */
function isPluginAdminPath(req: Request): boolean {
  const prefix = `${AUTH_BASE_PATH}/admin`;
  // Decoded and lower-cased before comparing, so `%61dmin` and `/ADMIN/` are
  // the same path to this check as they may be to the router underneath. There
  // is nothing else under `/api/auth` named `admin`, so matching loosely here
  // can only ever over-refuse an endpoint that does not exist.
  return normalizedPath(req).startsWith(prefix);
}

/**
 * The request's pathname, percent-decoded and lower-cased. `""` for a URL that
 * will not parse or will not decode — neither can reach a real endpoint, and a
 * path this function cannot read is not one to wave through.
 */
function normalizedPath(req: Request): string {
  let pathname: string;
  try {
    pathname = new URL(req.url).pathname;
  } catch {
    return "";
  }
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return "";
  }
  return pathname.toLowerCase();
}

export const GET = handle;
export const POST = handle;
