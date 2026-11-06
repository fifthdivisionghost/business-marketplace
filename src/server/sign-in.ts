import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.ts";
import { authOrigin, magicLinkLifetime, makeAuth, sendLink } from "./auth.ts";
import { authCookies, currentSession, failure, json, writeAuth } from "./security.ts";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

function browserCookie() {
  const secure = process.env.NODE_ENV === "production" || authOrigin().protocol === "https:";
  return { secure, name: secure ? "__Host-marketplace.intent" : "marketplace.intent" };
}

function browserSecret(headers: Headers) {
  const prefix = browserCookie().name + "=";
  const value = headers.get("cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export async function requestSignIn(headers: Headers, email: string) {
  const browser = browserSecret(headers) ?? randomBytes(32).toString("hex");
  const token = randomBytes(32).toString("hex");
  await writeAuth(async (tx) => {
    const now = new Date();
    await tx.signInIntent.deleteMany({ where: { expiresAt: { lte: now } } });
    await tx.signInIntent.create({
      data: {
        tokenDigest: digest(token),
        browserDigest: digest(browser),
        email,
        expiresAt: new Date(now.getTime() + magicLinkLifetime * 1000),
      },
    });
    await makeAuth(tx, token).api.signInMagicLink({ headers, body: { email } });
  });
  await sendLink(email, token);
  const { name, secure } = browserCookie();
  return json({ ok: true }, 200, [
    `${name}=${browser}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${magicLinkLifetime}${secure ? "; Secure" : ""}`,
  ]);
}

export async function verifySignIn(
  tx: Prisma.TransactionClient,
  auth: ReturnType<typeof makeAuth>,
  headers: Headers,
  token: string,
) {
  const browser = browserSecret(headers);
  if (!browser) return failure(401);
  const intent = await tx.signInIntent.findUnique({ where: { tokenDigest: digest(token) } });
  if (!intent || intent.browserDigest !== digest(browser) || intent.expiresAt <= new Date()) return failure(401);

  const current = await currentSession(tx, auth, headers);
  if (current && current.user.email !== intent.email) return failure(409);

  await tx.signInIntent.delete({ where: { tokenDigest: intent.tokenDigest } });
  const user = await tx.user.findUnique({ where: { email: intent.email }, select: { id: true, suspendedAt: true } });
  if (user?.suspendedAt) return failure(401);
  const response = await auth.api.magicLinkVerify({ query: { token }, headers, asResponse: true });
  if (response.status >= 500) throw new Error("Magic-link verification failed.");
  if (!response.ok) return failure(401);
  const cookies = authCookies(response);
  if (!cookies.length) throw new Error("Magic-link verification did not issue a session.");
  if (current) await tx.session.delete({ where: { id: current.id } });
  return json({ ok: true }, 200, cookies);
}
