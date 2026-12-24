import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { OAuthConsent } from "../../../components/account/OAuthConsent";
import { EmptyState } from "../../../components/system/EmptyState";
import { Prose, PublicPage } from "../../../components/system/PublicPage";
import { resolveIdentityFromHeaders } from "../../../lib/auth/identity";
import { hasNoSession } from "../../../lib/demo-admin/config";
import { pendingConsentFor } from "../../../lib/account/oauth-consent";
import { oauthClientName } from "../../../lib/data/api-tokens";
import { decideConsentAction } from "./actions";

/**
 * `/oauth/consent` — "*Claude* wants to access MakerLab as *you*" (MCP access
 * spec §3.4). The OAuth provider sends every authorization here (the auth
 * route forces `prompt=consent`), with the authorization request signed in the
 * query string. The page names the app as it registered itself, where the
 * grant would go and the role it would act with, and offers read-only. Nothing
 * is granted until Allow; Deny sends the browser back to the app with
 * `access_denied`.
 */

export const metadata = {
  title: "Connect an app",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function OAuthConsentPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("account.oauth");
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-sm text-muted-foreground sm:px-8">{t("loading")}</p>}>
      <Consent searchParams={searchParams} />
    </Suspense>
  );
}

async function Consent({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("account.oauth");
  const tRoles = await getTranslations("admin.roles");
  const params = await searchParams;
  const oauthQuery = signedQueryFrom(params);
  const identity = await resolveIdentityFromHeaders();

  const crumbs = [{ label: t("eyebrow") }];
  const refusal = (sentence: string) => (
    <PublicPage width="narrow" crumbs={crumbs} title={t("consentTitleGeneric")}>
      <EmptyState className="mt-4">{sentence}</EmptyState>
    </PublicPage>
  );

  // The demo identity (demo admin spec 2026-10-11) is nobody signed in too.
  if (hasNoSession(identity)) return refusal(t("consentSignedOut"));
  // The client and where the code goes come from the signed authorization
  // request, checked against the client's registration — never from anything
  // unsigned (security fix 2026-10-05).
  const pending = await pendingConsentFor(oauthQuery, identity.userId);
  if (!pending) return refusal(t("expired"));

  const registered = await oauthClientName(pending.clientId).catch(() => undefined);
  if (registered === undefined) return refusal(t("expired"));
  const client = (registered || t("unknownClient")).slice(0, 80);

  return (
    <PublicPage width="narrow" crumbs={crumbs} title={t("consentTitle", { client })}>
      <Prose className="pt-2">
        <p>{t("consentBody", { role: tRoles(identity.role), name: identity.name || identity.email || "" })}</p>
        <p>
          {t.rich("consentRedirect", {
            host: pending.redirectHost,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>
        <p>{t("consentSafety")}</p>
      </Prose>
      <OAuthConsent oauthQuery={oauthQuery} canWrite={pending.canWrite} action={decideConsentAction} />
    </PublicPage>
  );
}

/** The query string exactly as the provider signed it (repeated keys, such as `resource`, kept). */
function signedQueryFrom(params: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.append(key, value);
    else if (Array.isArray(value)) for (const v of value) query.append(key, v);
  }
  return query.toString();
}
