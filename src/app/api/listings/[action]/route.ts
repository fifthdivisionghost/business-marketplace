import { admitListing } from "../../../../server/listings/admission.ts";
import { auth, makeAuth } from "../../../../server/auth.ts";
import { db } from "../../../../server/db.ts";
import {
  allowedMutation, currentSession, failure, hasAdminProof, hasRole, localAdminRequest, readJson, writeAuth,
} from "../../../../server/security.ts";
import {
  approveInput, draftInput, editInput, idInput, rejectInput, versionInput,
} from "../../../../server/listings/fields.ts";
import {
  changeListing, createListing, ownerListing, ownerListings, reviewHistory, reviewListing, reviewListings,
} from "../../../../server/listings/service.ts";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ action: string }> };
const adminWrites = new Set(["approve", "reject", "publish", "suspend"]);
const sellerWrites = new Set(["create", "edit", "submit", "archive", "sold"]);

export async function GET(request: Request, { params }: Context) {
  const { action } = await params;
  if (action === "public") return failure(403); // Retired under SPEC 1.2, uniform for every ID and cookie.
  const admin = action === "review" || action === "queue" || action === "history";
  const collection = action === "mine" || action === "queue";
  if (!admin && !collection && action !== "owner" && action !== "public") return failure(404);
  const id = idInput.safeParse(new URL(request.url).searchParams.get("id"));
  if (!collection && !id.success) return failure(404);
  try {
    const session = await currentSession(db(), auth(), request.headers);
    if (!session) return failure(401);
    if (admin) {
      if (!localAdminRequest(request.headers) || !hasAdminProof(session)) return failure(403);
      if (collection) return await reviewListings(session.user.id);
      if (!id.success) return failure(404);
      return action === "history" ? await reviewHistory(id.data, session.user.id) : await reviewListing(id.data, session.user.id);
    }
    if (!hasRole(session, "SELLER") || session.user.sellerBlockedAt) return failure(403);
    return id.success && !collection ? await ownerListing(id.data, session.user.id) : await ownerListings(session.user.id);
  } catch {
    return failure(503);
  }
}

export async function POST(request: Request, { params }: Context) {
  const { action } = await params;
  const admin = adminWrites.has(action);
  if (!admin && !sellerWrites.has(action)) return failure(404);
  try {
    if (!allowedMutation(request)) return failure(403);
    if (!(await auth().api.authenticSessionCookie({ headers: request.headers })).authentic) return failure(401);
    const body = await readJson(request, 20 * 1024);
    if (body instanceof Response) return body;
    return await admitListing(() => writeAuth(async (tx) => {
      const session = await currentSession(tx, makeAuth(tx), request.headers);
      if (!session) return failure(401);
      if (admin) {
        if (!localAdminRequest(request.headers) || !hasAdminProof(session)) return failure(403);
      } else if (!hasRole(session, "SELLER") || session.user.sellerBlockedAt) {
        return failure(403);
      }
      const actorId = session.user.id;
      switch (action) {
        case "create": {
          const input = draftInput.safeParse(body.value);
          return input.success ? createListing(tx, actorId, input.data) : failure(400);
        }
        case "edit": {
          const input = editInput.safeParse(body.value);
          return input.success ? changeListing(tx, actorId, admin, { action, input: input.data }) : failure(400);
        }
        case "approve": {
          const input = approveInput.safeParse(body.value);
          return input.success ? changeListing(tx, actorId, admin, { action, input: input.data }) : failure(400);
        }
        case "reject": {
          const input = rejectInput.safeParse(body.value);
          return input.success ? changeListing(tx, actorId, admin, { action, input: input.data }) : failure(400);
        }
        case "submit":
        case "publish":
        case "suspend":
        case "archive":
        case "sold": {
          const input = versionInput.safeParse(body.value);
          return input.success ? changeListing(tx, actorId, admin, { action, input: input.data }) : failure(400);
        }
        default:
          return failure(404);
      }
    }));
  } catch {
    return failure(503);
  }
}
