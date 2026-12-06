import { createHash, timingSafeEqual } from "node:crypto";

export async function POST(request) {
  const config = process.env.DIDI_BEGINNER_EXERCISE;
  if (!config) return new Response(null, { status: 503 });
  const invitation = request.headers.get("x-lesson-code") || "";
  const { hash, data } = JSON.parse(config);
  const digest = createHash("sha256").update(invitation).digest();
  if (!timingSafeEqual(digest, Buffer.from(hash, "hex"))) return new Response(null, { status: 403 });
  return new Response(Buffer.from(data, "base64"), {
    headers: { "Content-Type": "audio/midi", "Cache-Control": "private, no-store" }
  });
}
