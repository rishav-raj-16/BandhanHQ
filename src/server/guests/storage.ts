import "server-only";
import { randomUUID } from "node:crypto";
import { S3Client, HeadObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { connectDatabase } from "../db/connection";
import { guestModels } from "./models";
import { weddingModels } from "../wedding/models";
import { GuestError, guestActor, organizerTransaction, notFound, conflict, recheckActor, auditParty } from "./service";
import { resolveGuest } from "./access";
export const MAX_CARD_BYTES = 10 * 1024 * 1024;
export const cardInput = z.object({ fileName: z.string().trim().min(1).max(160).regex(/^[^\x00-\x1f/\\]+$/), mimeType: z.enum(["image/jpeg", "image/png", "application/pdf"]), sizeBytes: z.number().int().min(1).max(MAX_CARD_BYTES) }).strict();
function storage() {
  const bucket = process.env.S3_CARD_BUCKET, region = process.env.AWS_REGION;
  if (!bucket || !region || !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket)) throw new GuestError("STORAGE_UNAVAILABLE", 503, "Invitation card storage is not configured. Digital invitations and RSVP are still available.");
  return { bucket, client: new S3Client({ region }) };
}
export function validCardSignature(bytes: Uint8Array, mime: string) {
  if (mime === "application/pdf") return Buffer.from(bytes.subarray(0, 5)).toString() === "%PDF-";
  if (mime === "image/png") return Buffer.from(bytes.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return mime === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
}
export async function grantCardUpload(token: string | undefined, raw: unknown) {
  const parsed = cardInput.safeParse(raw); if (!parsed.success) throw new GuestError("VALIDATION_FAILED", 422, "Choose a JPG, PNG or PDF up to 10 MiB with a valid filename.");
  const { bucket, client } = storage();
  return organizerTransaction(token, async (actor, session) => {
    const db = await connectDatabase(), wedding = await weddingModels(db).Wedding.findOne({ _id: actor.weddingId }).session(session).lean(); if (!wedding) notFound();
    if (await guestModels(db).Upload.countDocuments({ weddingId: actor.weddingId, createdAt: { $gte: new Date(Date.now() - 3600000) } }).session(session) >= 20) throw new GuestError("RATE_LIMITED", 429, "Card uploads are temporarily limited. Please try again later.");
    const key = `weddings/${actor.weddingId}/cards/${randomUUID()}`, expires = new Date(Date.now() + 5 * 60 * 1000);
    const [upload] = await guestModels(db).Upload.create([{ weddingId: actor.weddingId, userId: actor.user.id, s3Key: key, ...parsed.data, baseRevision: wedding.weddingCard?.revision ?? null, expiresAt: expires }], { session });
    const post = await createPresignedPost(client, { Bucket: bucket, Key: key, Expires: 300, Fields: { "Content-Type": parsed.data.mimeType, "success_action_status": "204" }, Conditions: [["content-length-range", parsed.data.sizeBytes, parsed.data.sizeBytes], { "Content-Type": parsed.data.mimeType }, { "success_action_status": "204" }] });
    return { uploadId: String(upload._id), ...post };
  });
}
export async function completeCardUpload(token: string | undefined, uploadId: string) {
  if (!/^[a-f\d]{24}$/i.test(uploadId)) notFound();
  const actor = await guestActor(token), db = await connectDatabase(), { Upload } = guestModels(db), { bucket, client } = storage();
  const reservation = await Upload.findOne({ _id: uploadId, weddingId: actor.weddingId, userId: actor.user.id }).lean(); if (!reservation) notFound();
  if (reservation.completedAt) return { saved: true };
  if (reservation.expiresAt <= new Date()) throw new GuestError("UPLOAD_EXPIRED", 409, "Upload authorization expired. Choose the file again.");
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: reservation.s3Key }));
  if (head.ContentLength === undefined || head.ContentLength !== reservation.sizeBytes || head.ContentLength > MAX_CARD_BYTES || head.ContentType !== reservation.mimeType) throw new GuestError("VALIDATION_FAILED", 422, "Uploaded file does not match the authorized size or type.");
  if (!head.VersionId || head.VersionId === "null") throw new GuestError("STORAGE_UNAVAILABLE", 503, "Enable S3 bucket versioning before uploading invitation cards.");
  const sample = await client.send(new GetObjectCommand({ Bucket: bucket, Key: reservation.s3Key, Range: "bytes=0-15", VersionId: head.VersionId }));
  const bytes = await sample.Body?.transformToByteArray(); if (!bytes || !validCardSignature(bytes, reservation.mimeType)) throw new GuestError("VALIDATION_FAILED", 422, "The uploaded file is not a supported invitation card.");
  // The presigned grant can be reused until expiry: bind reads to the verified immutable object version.
  await organizerTransaction(token, async (current, session) => {
    const wedding = await weddingModels(db).Wedding.findOne({ _id: current.weddingId }).session(session).lean(); if (!wedding) notFound();
    const latest = await Upload.findOne({ _id: reservation._id, weddingId: current.weddingId }).session(session).lean(); if (latest?.completedAt) return;
    if ((wedding.weddingCard?.revision ?? null) !== reservation.baseRevision) conflict();
    await weddingModels(db).Wedding.updateOne({ _id: current.weddingId }, { $set: { weddingCard: { s3Key: reservation.s3Key, fileName: reservation.fileName, mimeType: reservation.mimeType, sizeBytes: reservation.sizeBytes, uploadedByUserId: current.user.id, updatedAt: new Date(), revision: randomUUID(), versionId: head.VersionId } } }, { session });
    await Upload.updateOne({ _id: reservation._id }, { $set: { completedAt: new Date() } }, { session });
    await auditParty(current.weddingId, current.user.id, current.weddingId, "WEDDING_CARD_REPLACED", {}, session);
  }); return { saved: true };
}
export async function removeCard(token: string | undefined, revision: string) { return organizerTransaction(token, async (actor, session) => { const db = await connectDatabase(); const result = await weddingModels(db).Wedding.updateOne({ _id: actor.weddingId, "weddingCard.revision": revision }, { $set: { weddingCard: null } }, { session }); if (!result.modifiedCount) conflict(); await auditParty(actor.weddingId, actor.user.id, actor.weddingId, "WEDDING_CARD_REMOVED", {}, session); return { removed: true }; }); }
export async function downloadCard(token: string | undefined, guest: boolean) {
  const actor = guest ? null : await guestActor(token), context = guest ? await resolveGuest(token) : null;
  const weddingId = actor?.weddingId ?? context!.weddingId, db = await connectDatabase();
  const wedding = await weddingModels(db).Wedding.findOne({ _id: weddingId }).select("weddingCard").lean(); const card = wedding?.weddingCard; if (!card?.s3Key || !card.versionId) notFound();
  const { bucket, client } = storage();
  const url = await getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: card.s3Key, VersionId: card.versionId, ResponseContentType: "application/octet-stream", ResponseContentDisposition: `attachment; filename="invitation.${card.mimeType === "application/pdf" ? "pdf" : card.mimeType === "image/png" ? "png" : "jpg"}"` }), { expiresIn: 60 });
  if (actor) await recheckActor(actor); else await resolveGuest(token); return { url };
}
