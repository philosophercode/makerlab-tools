import "server-only";

import { APIError } from "better-auth/api";

import { isEmailBlocked } from "../data/blocked-emails";
import type { Db } from "../db/types";
import { isSuperAdminFloor } from "./super-admins";

/**
 * Refusing a blocked address at sign-in (auth spec amendment 2026-09-25,
 * "Remove a person, and block an address").
 *
 * Called from `databaseHooks.user.create.before` in `config.ts` — the same
 * place, and the same "no account is created" guarantee, as the domain rule.
 * Removal deletes the account and blocks the address in one transaction, so a
 * blocked address never has a row to sign in *to*: refusing to create one is
 * the whole of the control.
 *
 * **The floor outranks the list.** An address in `AUTH_SUPER_ADMIN_EMAILS` is
 * never blocked by the app, and a block that names one anyway (written before
 * the address joined the floor, or by hand) is ignored — the environment is the
 * lock-out guarantee, and a list in the database it protects cannot overrule it.
 */

/**
 * The code a refused sign-up carries. Better Auth's OAuth callback turns the
 * thrown error's message into `?error=<this>` on its error redirect, which the
 * auth route rewrites to {@link BLOCKED_SIGN_IN_PATH}.
 */
export const EMAIL_BLOCKED_CODE = "email_blocked";

/** Where a blocked address lands: the domain page's twin. */
export const BLOCKED_SIGN_IN_PATH = "/auth/blocked";

/**
 * The code a sign-up from outside the allowed domain carries, so the callback's
 * error redirect lands on the domain page (`DOMAIN_REJECTED_PATH` in
 * `config.ts`) instead of Better Auth's generic `unable_to_create_user`.
 */
export const EMAIL_NOT_ALLOWED_CODE = "email_not_allowed";

/**
 * Better Auth's code when the Google provider returned no user. With `hd` on
 * the provider, that is what an account outside the domain gets: the provider
 * checks the id token's `hd` claim and a personal account carries none, so it
 * is refused before this app's create hook ever sees the address.
 */
export const HOSTED_DOMAIN_REFUSED_CODE = "unable_to_get_user_info";

/** `DOMAIN_REJECTED_PATH`, repeated here because `config.ts` imports this module. */
const DOMAIN_REJECTED_SIGN_IN_PATH = "/auth/rejected";

/** True when `email` may not become an account. */
export async function isSignUpBlocked(email: string | null | undefined, db?: Db): Promise<boolean> {
  if (isSuperAdminFloor(email)) return false;
  return isEmailBlocked(email, db ? { db } : {});
}

/** The error the create hook throws for an address outside the allowed domain. */
export function emailNotAllowedError(): APIError {
  return APIError.from("FORBIDDEN", { message: EMAIL_NOT_ALLOWED_CODE, code: "EMAIL_NOT_ALLOWED" });
}

/** The error the create hook throws for a blocked address. */
export function emailBlockedError(): APIError {
  return APIError.from("FORBIDDEN", { message: EMAIL_BLOCKED_CODE, code: "EMAIL_BLOCKED" });
}

/**
 * If `response` is Better Auth sending a refused sign-up to its error page,
 * the same redirect pointed at {@link BLOCKED_SIGN_IN_PATH} (a blocked address)
 * or the domain page (an address outside the allowed domain) instead; otherwise
 * `response` unchanged. Cookies the callback set (clearing its state, naming
 * the refused address) ride along.
 *
 * `hostedDomainOnly` is true when the provider sends `hd` (no named
 * exceptions): then {@link HOSTED_DOMAIN_REFUSED_CODE} is the domain refusal
 * too, and goes to the domain page rather than Better Auth's bare error page
 * (auth spec amendment 2026-10-07). With named exceptions `hd` is not sent, and
 * that code means something else went wrong, so it is left alone.
 */
export function redirectBlockedSignIn(
  response: Response,
  { hostedDomainOnly = false }: { hostedDomainOnly?: boolean } = {}
): Response {
  if (response.status < 300 || response.status >= 400) return response;
  const location = response.headers.get("location");
  if (!location) return response;
  let url: URL;
  try {
    url = new URL(location, "http://localhost");
  } catch {
    return response;
  }
  // better-auth 1.7 puts the error's `code` (`EMAIL_NOT_ALLOWED`) in `error`
  // and its message in `error_description`; 1.6 put the message in `error`.
  // Compared case-insensitively, either way names the same refusal.
  const error = url.searchParams.get("error")?.toLowerCase() ?? null;
  const target =
    error === EMAIL_BLOCKED_CODE
      ? BLOCKED_SIGN_IN_PATH
      : error === EMAIL_NOT_ALLOWED_CODE || (hostedDomainOnly && error === HOSTED_DOMAIN_REFUSED_CODE)
        ? DOMAIN_REJECTED_SIGN_IN_PATH
        : null;
  if (!target) return response;
  const headers = new Headers(response.headers);
  headers.set("location", target);
  return new Response(null, { status: response.status, headers });
}
