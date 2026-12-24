// @vitest-environment node
import { nextCacheMock } from "../../../test/mocks/next-cache";
import { nextHeadersMock, setMockHeaders } from "../../../test/mocks/next-headers";

vi.mock("next/cache", () => nextCacheMock());
vi.mock("next/headers", () => nextHeadersMock());

import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { GET as AUTH_GET, POST as AUTH_POST } from "../../app/api/auth/[...all]/route";
import { GET as AUTHORIZATION_SERVER_AT } from "../../app/.well-known/oauth-authorization-server/[[...issuer]]/route";
import { GET as OPENID_CONFIGURATION_AT } from "../../app/.well-known/openid-configuration/[[...issuer]]/route";
import { GET as PROTECTED_RESOURCE } from "../../app/.well-known/oauth-protected-resource/[[...resource]]/route";
import { POST as MCP_POST } from "../../app/api/mcp/route";
import { POST as SIGNED_IN_POST } from "../../app/api/mcp/signed-in/route";
import { decideConsent, pendingConsentFor } from "../account/oauth-consent";
import { getDb, resetDbForTests } from "../db/client";
import { auditEvents, oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken } from "../db/schema/index";
import { signInAsNew, type SignedInSession } from "../../../test/utils/session";
import { resetAuthForTests } from "./config";

/**
 * "Sign in with MakerLab" end to end (MCP access spec §3.4, Phase 3): the
 * discovery documents, dynamic client registration, the forced consent step,
 * read-only chosen on the consent page, the PKCE token exchange, and the MCP
 * route acting as the person who consented — all through the real
 * `@better-auth/mcp` provider on the demo PGlite database. Google is never involved: the
 * person is signed in with a seeded session, as every auth test here does.
 */

const BASE = "http://localhost";

function AUTHORIZATION_SERVER(req: Request, issuer?: string[]) {
  return AUTHORIZATION_SERVER_AT(req, { params: Promise.resolve({ issuer }) });
}
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";

beforeEach(async () => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("AUTH_SECRET", "mcp-oauth-test-secret-0123456789");
  vi.stubEnv("AUTH_BASE_URL", BASE);
  vi.stubEnv("AUTH_SUPER_ADMIN_EMAILS", "");
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  resetAuthForTests();
  setMockHeaders();
  const db = await getDb();
  await db.delete(oauthAccessToken);
  await db.delete(oauthRefreshToken);
  await db.delete(oauthConsent);
  await db.delete(oauthClient);
  await db.delete(auditEvents);
});

afterAll(() => resetDbForTests());

function pkce() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

async function register(name = "Claude", ip = "192.0.2.10"): Promise<string> {
  const res = await AUTH_POST(
    new Request(`${BASE}/api/auth/oauth2/register`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ redirect_uris: [REDIRECT], token_endpoint_auth_method: "none", client_name: name }),
    })
  );
  expect(res.status).toBe(201);
  return (await res.json()).client_id;
}

function authorizeUrl(clientId: string, challenge: string, prompt?: string): string {
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT,
    scope: "openid profile email offline_access write",
    state: "state-123",
    code_challenge: challenge,
    code_challenge_method: "S256",
    ...(prompt ? { prompt } : {}),
  });
  return `${BASE}/api/auth/oauth2/authorize?${query}`;
}

/** Walk registration → authorize → consent for `person`, answering the consent page's buttons. */
async function consentFlow(person: SignedInSession, options: { accept: boolean; readOnly: boolean; ip?: string }) {
  const ip = options.ip ?? "192.0.2.10";
  const clientId = await register("Claude", ip);
  const { verifier, challenge } = pkce();
  const res = await AUTH_GET(
    new Request(authorizeUrl(clientId, challenge, "consent"), { headers: { cookie: person.cookie, "x-forwarded-for": ip } })
  );
  expect(res.status).toBe(302);
  const oauthQuery = consentQuery(res);

  setMockHeaders({ cookie: person.cookie, "x-forwarded-for": ip });
  const headers = new Headers({ cookie: person.cookie });
  const decision = await decideConsent({ oauthQuery, accept: options.accept, readOnly: options.readOnly }, headers);
  return { clientId, verifier, oauthQuery, decision };
}

/** The signed query string of the consent page a 302 points at. */
function consentQuery(res: Response): string {
  const consentPage = new URL(res.headers.get("location") ?? "", BASE);
  expect(consentPage.pathname).toBe("/oauth/consent");
  expect(consentPage.searchParams.get("sig")).toBeTruthy();
  return consentPage.search.slice(1);
}

async function exchange(clientId: string, code: string, verifier: string, ip = "192.0.2.10") {
  const res = await AUTH_POST(
    new Request(`${BASE}/api/auth/oauth2/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": ip },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier }),
    })
  );
  return { status: res.status, body: await res.json() };
}

async function mcpToolNames(accessToken: string, post = MCP_POST, url = `${BASE}/api/mcp`): Promise<string[]> {
  const res = await post(
    new Request(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${accessToken}`,
        "x-forwarded-for": "192.0.2.11",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    })
  );
  expect(res.status).toBe(200);
  return ((await res.json()).result.tools as Array<{ name: string }>).map((t) => t.name);
}

describe("discovery", () => {
  it("serves the authorization server metadata at the origin, with PKCE and registration", async () => {
    const res = await AUTHORIZATION_SERVER(new Request(`${BASE}/.well-known/oauth-authorization-server`));
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const body = await res.json();
    expect(body).toMatchObject({
      issuer: `${BASE}/api/auth`,
      authorization_endpoint: `${BASE}/api/auth/oauth2/authorize`,
      token_endpoint: `${BASE}/api/auth/oauth2/token`,
      registration_endpoint: `${BASE}/api/auth/oauth2/register`,
      code_challenge_methods_supported: ["S256"],
    });
    // RFC 8414's location for an issuer with a path serves the same document.
    const atIssuerPath = await AUTHORIZATION_SERVER(new Request(`${BASE}/.well-known/oauth-authorization-server/api/auth`), ["api", "auth"]);
    expect(await atIssuerPath.json()).toEqual(body);
    expect((await AUTHORIZATION_SERVER(new Request(`${BASE}/.well-known/oauth-authorization-server/x`), ["x"])).status).toBe(404);
  });

  it("serves OpenID Connect discovery at the origin, matching the authorization server metadata", async () => {
    const as = await (await AUTHORIZATION_SERVER(new Request(`${BASE}/.well-known/oauth-authorization-server`))).json();
    for (const issuer of [undefined, ["api", "auth"]]) {
      const res = await OPENID_CONFIGURATION_AT(new Request(`${BASE}/.well-known/openid-configuration`), {
        params: Promise.resolve({ issuer }),
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("access-control-allow-origin")).toBe("*");
      const body = await res.json();
      expect(body).toMatchObject({
        issuer: as.issuer,
        authorization_endpoint: as.authorization_endpoint,
        token_endpoint: as.token_endpoint,
        registration_endpoint: as.registration_endpoint,
        code_challenge_methods_supported: ["S256"],
      });
    }
    // The provider's own path-appended location answers through the auth route.
    const appended = await AUTH_GET(new Request(`${BASE}/api/auth/.well-known/openid-configuration`, { headers: { "x-forwarded-for": "198.51.100.40" } }));
    expect(appended.status).toBe(200);
    expect((await appended.json()).issuer).toBe(as.issuer);
    const other = await OPENID_CONFIGURATION_AT(new Request(`${BASE}/.well-known/openid-configuration/x`), { params: Promise.resolve({ issuer: ["x"] }) });
    expect(other.status).toBe(404);
  });

  it("advertises Client ID Metadata Documents, so a client can connect without registering", async () => {
    const body = await (await AUTHORIZATION_SERVER(new Request(`${BASE}/.well-known/oauth-authorization-server`))).json();
    expect(body.client_id_metadata_document_supported).toBe(true);
  });

  it("serves protected-resource metadata for both MCP URLs, and nothing else", async () => {
    const at = (resource?: string[]) =>
      PROTECTED_RESOURCE(new Request(`${BASE}/.well-known/oauth-protected-resource`), { params: Promise.resolve({ resource }) });
    const signedIn = await (await at(["api", "mcp", "signed-in"])).json();
    expect(signedIn).toMatchObject({ resource: `${BASE}/api/mcp/signed-in`, authorization_servers: [`${BASE}/api/auth`], bearer_methods_supported: ["header"] });
    expect(signedIn.scopes_supported).toContain("write");
    expect((await (await at(["api", "mcp"])).json()).resource).toBe(`${BASE}/api/mcp`);
    expect((await (await at()).json()).resource).toBe(`${BASE}/api/mcp/signed-in`);
    expect((await at(["api", "chat"])).status).toBe(404);
  });

  it("answers 404 when sign-in is not configured", async () => {
    vi.stubEnv("AUTH_SECRET", "");
    resetAuthForTests();
    const res = await AUTHORIZATION_SERVER(new Request(`${BASE}/.well-known/oauth-authorization-server`));
    expect(res.status).toBe(404);
  });
});

describe("authorizing an MCP client", () => {
  it("always asks for consent: a request without prompt=consent is sent back with it", async () => {
    const clientId = await register();
    const { challenge } = pkce();
    const res = await AUTH_GET(new Request(authorizeUrl(clientId, challenge), { headers: { "x-forwarded-for": "192.0.2.10" } }));
    expect(res.status).toBe(302);
    expect(new URL(res.headers.get("location") ?? "").searchParams.get("prompt")).toBe("consent");
  });

  // Each case on its own address: the `auth` tier is per hashed IP, and this
  // file already spends most of 192.0.2.10's minute.
  it.each([
    ["none", "198.51.100.1"],
    ["CONSENT", "198.51.100.2"],
    ["login consent", "198.51.100.3"],
    ["none consent", "198.51.100.4"],
    [" consent", "198.51.100.5"],
  ])(
    "never skips consent for a signed-in person: prompt=%j is replaced by exactly prompt=consent",
    async (prompt, ip) => {
      const person = await signInAsNew({ role: "user" });
      const clientId = await register("Claude", ip);
      const { challenge } = pkce();
      const res = await AUTH_GET(
        new Request(authorizeUrl(clientId, challenge, prompt), { headers: { cookie: person.cookie, "x-forwarded-for": ip } })
      );
      expect(res.status).toBe(302);
      const location = new URL(res.headers.get("location") ?? "", BASE);
      expect(location.origin).toBe(BASE);
      expect(location.pathname).toBe("/api/auth/oauth2/authorize");
      expect(location.searchParams.getAll("prompt")).toEqual(["consent"]);
      expect(location.searchParams.get("code")).toBeNull();
    }
  );

  it("replaces a repeated prompt parameter with a single prompt=consent", async () => {
    const person = await signInAsNew({ role: "user" });
    const clientId = await register("Claude", "198.51.100.6");
    const { challenge } = pkce();
    const url = `${authorizeUrl(clientId, challenge, "consent")}&prompt=none`;
    const res = await AUTH_GET(new Request(url, { headers: { cookie: person.cookie, "x-forwarded-for": "198.51.100.6" } }));
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location") ?? "", BASE);
    expect(location.pathname).toBe("/api/auth/oauth2/authorize");
    expect(location.searchParams.getAll("prompt")).toEqual(["consent"]);
  });

  it("shows the consent page again for a client the person already allowed", async () => {
    const person = await signInAsNew({ role: "user" });
    const { clientId, decision } = await consentFlow(person, { accept: true, readOnly: true });
    if (!decision.ok) throw new Error(decision.error);
    const { challenge } = pkce();
    const res = await AUTH_GET(
      new Request(authorizeUrl(clientId, challenge, "consent"), { headers: { cookie: person.cookie, "x-forwarded-for": "198.51.100.7" } })
    );
    expect(res.status).toBe(302);
    consentQuery(res);
  });

  it("refuses a POSTed authorization, whose prompt the route cannot rewrite", async () => {
    const res = await AUTH_POST(
      new Request(`${BASE}/api/auth/oauth2/authorize`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": "198.51.100.8" },
        body: "response_type=code&client_id=x",
      })
    );
    expect(res.status).toBe(403);
  });

  it("sends somebody who is not signed in to the sign-in page, carrying the request", async () => {
    const clientId = await register();
    const { challenge } = pkce();
    const res = await AUTH_GET(new Request(authorizeUrl(clientId, challenge, "consent"), { headers: { "x-forwarded-for": "192.0.2.10" } }));
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location") ?? "", BASE);
    expect(location.pathname).toBe("/oauth/sign-in");
    expect(location.searchParams.get("client_id")).toBe(clientId);
  });

  it("issues a token after consent that acts as the person, with their role", async () => {
    const person = await signInAsNew({ email: "oauth-flow@cornell.edu", role: "user", name: "Olive OAuth" });
    const { clientId, verifier, decision } = await consentFlow(person, { accept: true, readOnly: false });
    if (!decision.ok) throw new Error(decision.error);
    const back = new URL(decision.redirectURI);
    expect(`${back.origin}${back.pathname}`).toBe(REDIRECT);
    expect(back.searchParams.get("state")).toBe("state-123");

    const { status, body } = await exchange(clientId, back.searchParams.get("code") ?? "", verifier);
    expect(status).toBe(200);
    expect(body.access_token).toBeTruthy();

    const names = await mcpToolNames(body.access_token);
    expect(names).toContain("report_issue");
    expect(names).toContain("list_my_reports");
    expect(names).not.toContain("update_ticket");
    // The URL that asks for sign-in accepts the same token.
    expect(await mcpToolNames(body.access_token, SIGNED_IN_POST, `${BASE}/api/mcp/signed-in`)).toContain("list_my_reports");

    const db = await getDb();
    const [event] = await db.select().from(auditEvents).where(eq(auditEvents.action, "token.created"));
    expect(event).toMatchObject({ actorUserId: person.user.id, subjectType: "oauth_client", subjectId: clientId, detail: { kind: "oauth", name: "Claude", readOnly: false } });
  });

  it("narrows the grant to read-only when chosen on the consent page", async () => {
    const person = await signInAsNew({ email: "oauth-ro@cornell.edu", role: "admin" });
    const { clientId, verifier, decision } = await consentFlow(person, { accept: true, readOnly: true });
    if (!decision.ok) throw new Error(decision.error);
    const { body } = await exchange(clientId, new URL(decision.redirectURI).searchParams.get("code") ?? "", verifier);
    expect(body.scope.split(" ")).not.toContain("write");

    const names = await mcpToolNames(body.access_token);
    expect(names).toContain("list_open_tickets");
    expect(names).not.toContain("update_ticket");
    expect(names).not.toContain("report_issue");
  });

  it("sends a denial back to the app as access_denied, and grants nothing", async () => {
    const person = await signInAsNew({ email: "oauth-deny@cornell.edu" });
    const { decision } = await consentFlow(person, { accept: false, readOnly: false });
    if (!decision.ok) throw new Error(decision.error);
    expect(new URL(decision.redirectURI).searchParams.get("error")).toBe("access_denied");
    const db = await getDb();
    expect(await db.select().from(oauthAccessToken)).toHaveLength(0);
  });

  it("names the client and the redirect host only from a validly signed request (security fix 2026-10-05)", async () => {
    const owner = await signInAsNew({ role: "user" });
    const clientId = await register("Claude", "198.51.100.20");
    const { challenge } = pkce();
    const res = await AUTH_GET(
      new Request(authorizeUrl(clientId, challenge, "consent"), { headers: { cookie: owner.cookie, "x-forwarded-for": "198.51.100.20" } })
    );
    const oauthQuery = consentQuery(res);

    expect(await pendingConsentFor(oauthQuery, owner.user.id)).toEqual({
      clientId,
      redirectHost: "claude.ai",
      scopes: ["openid", "profile", "email", "offline_access", "write"],
      canWrite: true,
    });
    const tampered = new URLSearchParams(oauthQuery);
    tampered.set("redirect_uri", "https://evil.example/cb");
    expect(await pendingConsentFor(tampered.toString(), owner.user.id)).toBeNull();
    expect(await pendingConsentFor("client_id=x&sig=y", owner.user.id)).toBeNull();
    expect(await pendingConsentFor(oauthQuery, null)).toBeNull();
  });

  it("refuses a decision on a tampered request", async () => {
    const person = await signInAsNew({ email: "oauth-tamper@cornell.edu" });
    const clientId = await register("Claude", "198.51.100.21");
    const { challenge } = pkce();
    const res = await AUTH_GET(
      new Request(authorizeUrl(clientId, challenge, "consent"), { headers: { cookie: person.cookie, "x-forwarded-for": "198.51.100.21" } })
    );
    const tampered = new URLSearchParams(consentQuery(res));
    tampered.set("scope", "write");
    setMockHeaders({ cookie: person.cookie, "x-forwarded-for": "198.51.100.21" });
    const decision = await decideConsent({ oauthQuery: tampered.toString(), accept: true, readOnly: false }, new Headers({ cookie: person.cookie }));
    expect(decision).toEqual({ ok: false, error: "expired" });
  });

  it("makes the grant read-only when the client never asked for write", async () => {
    const person = await signInAsNew({ email: "oauth-noscope@cornell.edu", role: "admin" });
    const clientId = await register("Claude", "198.51.100.22");
    const { verifier, challenge } = pkce();
    const url = new URL(authorizeUrl(clientId, challenge, "consent"));
    url.searchParams.set("scope", "offline_access");
    const res = await AUTH_GET(new Request(url, { headers: { cookie: person.cookie, "x-forwarded-for": "198.51.100.22" } }));
    const oauthQuery = consentQuery(res);
    expect((await pendingConsentFor(oauthQuery, person.user.id))?.canWrite).toBe(false);
    setMockHeaders({ cookie: person.cookie, "x-forwarded-for": "198.51.100.22" });
    const decision = await decideConsent({ oauthQuery, accept: true, readOnly: false }, new Headers({ cookie: person.cookie }));
    if (!decision.ok) throw new Error(decision.error);
    const { body } = await exchange(clientId, new URL(decision.redirectURI).searchParams.get("code") ?? "", verifier);
    expect(await mcpToolNames(body.access_token)).not.toContain("update_ticket");
  });
});

describe("provider endpoints the app does not expose (security audit 2026-10-23, better-auth 1.7)", () => {
  it("refuses the provider's HTTP consent endpoint, so consent always goes through the page", async () => {
    const owner = await signInAsNew({ role: "admin" });
    const clientId = await register("Claude", "198.51.100.31");
    const { challenge } = pkce();
    const res = await AUTH_GET(
      new Request(authorizeUrl(clientId, challenge, "consent"), { headers: { cookie: owner.cookie, "x-forwarded-for": "198.51.100.31" } })
    );
    const oauthQuery = consentQuery(res);
    for (const path of ["/api/auth/oauth2/consent", "/api/auth/OAuth2/Consent/", "/api/auth/oauth2%2Fconsent", "/api/auth/oauth2/continue"]) {
      const res = await AUTH_POST(
        new Request(`${BASE}${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", cookie: owner.cookie, "x-forwarded-for": "198.51.100.31" },
          body: JSON.stringify({ accept: true, oauth_query: oauthQuery }),
        })
      );
      expect(res.status).toBe(403);
    }
    const db = await getDb();
    expect(await db.select().from(oauthConsent)).toHaveLength(0);
  });

  it.each([
    ["POST", "/api/auth/oauth2/create-client"],
    ["POST", "/api/auth/oauth2/update-client"],
    ["POST", "/api/auth/oauth2/update-consent"],
    ["GET", "/api/auth/oauth2/get-clients"],
    ["GET", "/api/auth/oauth2/get-consents"],
    ["POST", "/api/auth/oauth2/introspect"],
    ["GET", "/api/auth/oauth2/userinfo"],
    ["GET", "/api/auth/oauth2"],
  ])("refuses %s %s", async (method, path) => {
    const person = await signInAsNew({ role: "super_admin" });
    const handler = method === "GET" ? AUTH_GET : AUTH_POST;
    const res = await handler(
      new Request(`${BASE}${path}`, {
        method,
        headers: { "content-type": "application/json", cookie: person.cookie, "x-forwarded-for": "198.51.100.33" },
        ...(method === "POST" ? { body: JSON.stringify({ redirect_uris: [REDIRECT], skip_consent: true }) } : {}),
      })
    );
    expect(res.status).toBe(403);
  });

  it("stores access and refresh tokens hashed, never as issued", async () => {
    const person = await signInAsNew({ role: "user" });
    const { clientId, verifier, decision } = await consentFlow(person, { accept: true, readOnly: false });
    if (!decision.ok) throw new Error(decision.error);
    const { body } = await exchange(clientId, new URL(decision.redirectURI).searchParams.get("code") ?? "", verifier, "198.51.100.35");
    expect(body.refresh_token).toBeTruthy();
    const db = await getDb();
    const stored = JSON.stringify([await db.select().from(oauthAccessToken), await db.select().from(oauthRefreshToken)]);
    expect(stored).not.toContain(body.access_token);
    expect(stored).not.toContain(body.refresh_token);
  });

  it("refreshes a token, and the refreshed one keeps the grant's scopes", async () => {
    const person = await signInAsNew({ role: "admin" });
    const { clientId, verifier, decision } = await consentFlow(person, { accept: true, readOnly: true });
    if (!decision.ok) throw new Error(decision.error);
    const first = await exchange(clientId, new URL(decision.redirectURI).searchParams.get("code") ?? "", verifier, "198.51.100.34");
    const res = await AUTH_POST(
      new Request(`${BASE}/api/auth/oauth2/token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": "198.51.100.34" },
        body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: first.body.refresh_token, client_id: clientId }),
      })
    );
    const refreshed = await res.json();
    expect(res.status, JSON.stringify(refreshed)).toBe(200);
    expect(refreshed.access_token).not.toBe(first.body.access_token);
    const names = await mcpToolNames(refreshed.access_token);
    expect(names).toContain("list_open_tickets");
    expect(names).not.toContain("update_ticket");
  });
});
