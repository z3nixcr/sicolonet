import "server-only";

export function authOrigin(value: string | undefined, mode: string | undefined) {
  const invalid = "Invalid BETTER_AUTH_URL";
  if (!value || !URL.canParse(value)) throw new Error(invalid);
  const url = new URL(value);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const allowHttp = local && (mode === "development" || mode === "test");

  // Exact, canonical origin only. Never infer links from request headers.
  if (
    (value !== url.origin && value !== url.origin + "/") ||
    url.hostname.includes("*") ||
    url.port === "0" ||
    (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:"))
  ) {
    throw new Error(invalid);
  }
  return url.origin;
}

export function readAuthConfig(env: NodeJS.ProcessEnv) {
  const secret = env.BETTER_AUTH_SECRET;
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret) || /^(..)\1{31}$/i.test(secret)) {
    throw new Error("Invalid BETTER_AUTH_SECRET");
  }
  if (env.BETTER_AUTH_SECRETS || env.BETTER_AUTH_TRUSTED_ORIGINS) {
    throw new Error("Unexpected Better Auth environment overrides");
  }
  const baseURL = authOrigin(env.BETTER_AUTH_URL, env.NODE_ENV);
  return { secret, baseURL };
}
