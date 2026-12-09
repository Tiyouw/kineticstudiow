import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { signedUpload } from "@/cms/db";
import { admin, bad } from "@/cms/admin-api";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "image/heif": "heif" };
const MAX = 40 * 1024 * 1024;

/** Step 1 of a photo upload: a new image id and a URL the browser PUTs the original to (straight into R2). */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { type, size } = (await req.json().catch(() => ({}))) as { type?: string; size?: number };
    const ext = TYPES[String(type)];
    if (!ext) return bad("Format foto tidak didukung. Pakai JPG, PNG, WebP atau HEIC.");
    if (!size || size > MAX) return bad("Foto terlalu besar (maks. 40 MB).");
    const id = randomBytes(20).toString("hex");
    return NextResponse.json({ id, ext, url: await signedUpload(`img/${id}/orig.${ext}`) });
  });
}
