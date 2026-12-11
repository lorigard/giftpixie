/**
 * Sign-in for GiftPixie: an emailed 6-digit code, no passwords (Better Auth + email OTP).
 * Users, sessions and codes live in the app's own D1 database.
 */
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { sendCode } from "./email.ts";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Signs session cookies. A wrangler secret in production; .dev.vars locally. */
  BETTER_AUTH_SECRET: string;
  /** The app's address, e.g. https://giftplanner.helloloucreative.com */
  BETTER_AUTH_URL: string;
  /** Resend API key (wrangler secret). Without it, codes are only logged (local development). */
  RESEND_API_KEY?: string;
  /** "From" address for sign-in emails. */
  EMAIL_FROM?: string;
  /** "development" turns on the local-only test helpers in index.ts. Never set in production. */
  ENVIRONMENT?: string;
}

/** Codes sent in local development, so automated tests can sign in. Empty in production. */
export const devCodes = new Map<string, string>();

/** Options shared by the Worker and the schema generator (scripts/auth-schema.ts). */
export function authOptions(env: Pick<Env, "BETTER_AUTH_SECRET" | "BETTER_AUTH_URL" | "RESEND_API_KEY" | "EMAIL_FROM" | "ENVIRONMENT">, waitUntil?: (p: Promise<unknown>) => void) {
  return {
    appName: "GiftPixie",
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    session: {
      expiresIn: 60 * 60 * 24 * 60, // stay signed in for 60 days...
      updateAge: 60 * 60 * 24, // ...renewed at most once a day while in use
      freshAge: 60 * 15, // deleting the account needs a sign-in code from the last 15 minutes
    },
    user: {
      deleteUser: { enabled: true },
    },
    rateLimit: {
      // Off only for local development and automated tests, which all come from one address.
      enabled: env.ENVIRONMENT !== "development",
      // Workers don't share memory between requests, so counts are kept in the database.
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/email-otp/send-verification-otp": { window: 60 * 10, max: 5 },
        "/sign-in/email-otp": { window: 60 * 10, max: 10 },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      ...(waitUntil ? { backgroundTasks: { handler: waitUntil } } : {}),
    },
    telemetry: { enabled: false },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 60 * 10,
        allowedAttempts: 5,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in") return;
          if (env.ENVIRONMENT === "development") devCodes.set(email.toLowerCase(), otp);
          const sending = sendCode(env, email, otp);
          // Don't make the request wait on the email (and don't reveal timing).
          if (waitUntil) waitUntil(sending); else await sending;
        },
      }),
    ],
  } satisfies BetterAuthOptions;
}

export function createAuth(env: Env, waitUntil?: (p: Promise<unknown>) => void) {
  return betterAuth({ ...authOptions(env, waitUntil), database: env.DB });
}

export type Auth = ReturnType<typeof createAuth>;
