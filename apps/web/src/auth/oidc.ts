import { UserManager } from "oidc-client-ts";

const authority = import.meta.env.VITE_OIDC_AUTHORITY?.trim();
const clientId = import.meta.env.VITE_OIDC_CLIENT_ID?.trim();
const resource = import.meta.env.VITE_OIDC_RESOURCE?.trim();
const redirectUri =
  import.meta.env.VITE_OIDC_REDIRECT_URI?.trim() ||
  `${window.location.origin}/auth/callback`;
const postLogoutRedirectUri =
  import.meta.env.VITE_OIDC_LOGOUT_REDIRECT_URI?.trim() ||
  window.location.origin;

export const oidcConfigured = Boolean(authority && clientId && resource);

export const oidcUserManager = oidcConfigured
  ? new UserManager({
      authority: authority!,
      client_id: clientId!,
      redirect_uri: redirectUri,
      post_logout_redirect_uri: postLogoutRedirectUri,
      response_type: "code",
      scope: [
        "openid",
        "profile",
        "email",
        "bizpilot:connect",
        "business:read",
        "business:write",
        "customers:read",
        "customers:write",
        "leads:read",
        "leads:write",
        "quotations:read",
        "quotations:write",
        "invoices:read",
        "invoices:write",
        "payments:read",
        "payments:write",
        "reports:read",
      ].join(" "),
      resource,
      extraTokenParams: { resource },
      automaticSilentRenew: false,
      loadUserInfo: true,
    })
  : null;
