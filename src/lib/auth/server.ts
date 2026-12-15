import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

import { getPrisma } from "../db/prisma";
import { readAuthConfig } from "./config";

export type SendAuthMail = (message: {
  kind: "verify" | "reset";
  email: string;
  url: string;
  token: string;
}) => Promise<void>;

// The caller supplies the delivery channel and owns the instance lifetime.
export function createAuth(send: SendAuthMail) {
  if (typeof send !== "function") throw new Error("Missing auth mail delivery");
  const { baseURL, secret } = readAuthConfig(process.env);

  return betterAuth({
    baseURL,
    secret,
    trustedOrigins: [baseURL],
    advanced: { useSecureCookies: baseURL.startsWith("https:") },
    database: prismaAdapter(getPrisma(), {
      provider: "postgresql",
      transaction: true,
    }),
    session: { cookieCache: { enabled: false } },
    emailVerification: {
      sendOnSignIn: true,
      sendVerificationEmail: ({ user, url, token }) =>
        send({ kind: "verify", email: user.email, url, token }),
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url, token }) =>
        send({ kind: "reset", email: user.email, url, token }),
    },
    telemetry: { enabled: false },
    logger: { disabled: true },
  });
}
