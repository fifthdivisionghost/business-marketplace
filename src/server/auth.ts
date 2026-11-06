import { prismaAdapter } from "@better-auth/prisma-adapter";
import { APIError, betterAuth } from "better-auth";
import { createAuthEndpoint, sessionMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { magicLink, twoFactor } from "better-auth/plugins";
import nodemailer from "nodemailer";
import type { Prisma } from "../generated/prisma/client.ts";
import { db } from "./db.ts";

export function authOrigin() {
  const configured = process.env.BETTER_AUTH_URL;
  if (!configured) throw new Error("BETTER_AUTH_URL is required.");
  const url = new URL(configured);
  if (url.pathname !== "/" || url.username || url.password || url.search || url.hash) {
    throw new Error("BETTER_AUTH_URL must be an origin.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopback(url))) {
    throw new Error("Use HTTPS outside loopback.");
  }
  return url;
}

export function isLoopback(url: URL) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}

export function adminEnabled() {
  return process.env.APP_LOCAL_ADMIN === "true" && isLoopback(authOrigin());
}

export async function sendLink(email: string, token: string) {
  const origin = authOrigin();
  if (!isLoopback(origin)) throw new Error("External auth email is unavailable.");
  const host = process.env.SMTP_HOST ?? "127.0.0.1";
  if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
    throw new Error("Mailpit must be local.");
  }
  const sender = process.env.MAIL_FROM;
  if (!sender) throw new Error("MAIL_FROM is required.");
  const confirmation = new URL("/confirm", origin);
  confirmation.hash = new URLSearchParams({ token }).toString();
  const transport = nodemailer.createTransport({
    host, port: Number(process.env.SMTP_PORT ?? "11025"),
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
  });
  await transport.sendMail({
    from: sender, to: email, subject: "Confirm your marketplace sign-in",
    text: `Open this link and confirm sign-in within five minutes.\n\n${confirmation.href}\n`,
  });
}

// Uses the same supported context verifier and configured cookie name as getSession,
// without session middleware or a database lookup.
const authenticSessionCookie = createAuthEndpoint("/marketplace/authentic-session-cookie", {
  method: "GET",
  metadata: { SERVER_ONLY: true },
}, async (ctx) => ({
  authentic: Boolean(await ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret)),
}));

// Only called by the application's MFA service after a factor succeeds.
const rotateMfaSession = createAuthEndpoint("/marketplace/rotate-mfa-session", {
  method: "POST",
  use: [sessionMiddleware],
  metadata: { SERVER_ONLY: true },
}, async (ctx) => {
  const { user, session: old } = ctx.context.session;
  const replacement = await ctx.context.internalAdapter.createSession(user.id);
  if (!replacement) throw APIError.fromStatus("INTERNAL_SERVER_ERROR");
  await ctx.context.internalAdapter.deleteSession(old.token);
  await setSessionCookie(ctx, { user, session: replacement });
  return ctx.json({ ok: true });
});

export const magicLinkLifetime = 300;
export function makeAuth(client: Prisma.TransactionClient, issueToken?: string) {
  const origin = authOrigin();
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("A high-entropy BETTER_AUTH_SECRET is required.");
  return betterAuth({
    appName: "Business Marketplace",
    baseURL: origin.origin,
    secret,
    database: prismaAdapter(client, { provider: "postgresql", transaction: false }),
    emailAndPassword: { enabled: false },
    databaseHooks: {
      user: { create: { after: async (user) => {
        await client.userRole.create({ data: { userId: user.id, role: "BUYER" } });
      } } },
    },
    session: {
      cookieCache: { enabled: false },
      disableSessionRefresh: true,
      deferSessionRefresh: true,
      expiresIn: 8 * 60 * 60,
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production" || origin.protocol === "https:",
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    logger: { disabled: true },
    telemetry: { enabled: false },
    plugins: [
      magicLink({
        expiresIn: magicLinkLifetime,
        storeToken: "hashed",
        generateToken: () => {
          if (!issueToken) throw new Error("Magic-link issuance requires an application intent.");
          return issueToken;
        },
        // The route sends mail after the intent and verification row commit.
        sendMagicLink: async () => {},
      }),
      { id: "marketplace-mfa-session", endpoints: { rotateMfaSession, authenticSessionCookie } },
      twoFactor({ allowPasswordless: true, backupCodeOptions: { storeBackupCodes: "encrypted" } }),
    ],
  });
}

let instance: ReturnType<typeof makeAuth> | undefined;
export function auth() {
  return instance ??= makeAuth(db());
}
