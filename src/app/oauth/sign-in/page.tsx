import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { OAuthSignIn } from "../../../components/account/OAuthSignIn";
import { Prose, PublicPage } from "../../../components/system/PublicPage";
import { Button } from "@/components/ui/button";
import { AUTH_BASE_PATH } from "../../../lib/auth/config";
import { resolveIdentityFromHeaders } from "../../../lib/auth/identity";
import { hasNoSession } from "../../../lib/demo-admin/config";
import { oauthClientName } from "../../../lib/data/api-tokens";
import { siteConfig } from "../../../lib/site-config";

/**
 * `/oauth/sign-in` — where an MCP client's OAuth authorization sends somebody
 * who is not signed in yet (MCP access spec §3.4; the OAuth provider's
 * `loginPage`). The provider appends the authorization's own query string
 * (signed); this page signs the person in with Google and returns them to that
 * same authorization, which then asks for consent.
 */

export const metadata = {
  title: "Sign in to connect an app",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function OAuthSignInPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("account.oauth");
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-sm text-muted-foreground sm:px-8">{t("loading")}</p>}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

/** The provider's signature fields: meaningful on this hop only, not part of the request. */
const SIGNATURE_PARAMS = new Set(["sig", "exp", "ba_iat", "ba_pl", "ba_param"]);

/**
 * The authorization to resume, rebuilt from the query the provider passed
 * along. It goes back through `/oauth2/authorize` like any other request, so
 * nothing here is trusted: the provider checks it again, and the auth route
 * makes it ask for consent.
 */
function resumeUrlFor(params: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (SIGNATURE_PARAMS.has(key)) continue;
    if (typeof value === "string") query.append(key, value);
    else if (Array.isArray(value)) for (const v of value) query.append(key, v);
  }
  return `${AUTH_BASE_PATH}/oauth2/authorize?${query.toString()}`;
}

async function SignIn({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("account.oauth");
  const params = await searchParams;
  const clientId = typeof params.client_id === "string" ? params.client_id : "";
  const registered = clientId ? await oauthClientName(clientId).catch(() => undefined) : undefined;
  const client = (registered || t("unknownClient")).slice(0, 80);
  const resumeUrl = resumeUrlFor(params);
  const identity = await resolveIdentityFromHeaders();

  const crumbs = [{ label: t("eyebrow") }];
  if (!hasNoSession(identity)) {
    return (
      <PublicPage width="narrow" crumbs={crumbs} title={t("signInTitle", { client })} lede={t("alreadySignedIn")}>
        <div className="pt-4">
          <Button asChild variant="default">
            <a href={resumeUrl}>{t("continue")}</a>
          </Button>
        </div>
      </PublicPage>
    );
  }

  return (
    <PublicPage width="narrow" crumbs={crumbs} title={t("signInTitle", { client })}>
      <Prose className="pt-2">
        <p>{t("signInBody", { client, institution: siteConfig.institution })}</p>
      </Prose>
      <OAuthSignIn resumeUrl={resumeUrl} />
    </PublicPage>
  );
}
