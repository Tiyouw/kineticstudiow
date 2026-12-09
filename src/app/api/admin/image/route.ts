import { NextResponse } from "next/server";
import sharp from "sharp";
import { getObject, putObject, sql } from "@/cms/db";
import { sizesFor } from "@/cms/image";
import { admin, bad } from "@/cms/admin-api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic", heif: "image/heif" };

/**
 * Step 2 of a photo upload: the original is in R2; make the WebP sizes and the share JPEG, record the image and
 * return the value an image field stores. The original is kept as it is.
 */
export async function POST(req: Request) {
  return admin(req, async () => {
    const { id, ext } = (await req.json().catch(() => ({}))) as { id?: string; ext?: string };
    if (!id || !/^[a-f0-9]{40}$/.test(id) || !ext || !MIME[ext]) return bad("Tidak valid.");
    const orig = await getObject(`img/${id}/orig.${ext}`);
    const base = sharp(orig, { failOn: "none" }).rotate(); // phone photos: apply the EXIF rotation
    const meta = await base.metadata();
    const upright = (meta.orientation ?? 1) >= 5;
    const w = (upright ? meta.height : meta.width) ?? 0, h = (upright ? meta.width : meta.height) ?? 0;
    if (!w || !h) return bad("File ini bukan gambar yang bisa dibaca.");
    const sizes = sizesFor(w);
    for (const n of sizes) {
      const webp = await base.clone().resize({ width: n, withoutEnlargement: true }).webp({ quality: 82, effort: 5 }).toBuffer();
      await putObject(`img/${id}/w${n}.webp`, webp, "image/webp");
    }
    const jpg = await base.clone().resize({ width: 1440, withoutEnlargement: true }).flatten({ background: "#F4EEDF" }).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
    await putObject(`img/${id}/j1440.jpg`, jpg, "image/jpeg");
    await sql("insert or replace into images (id, ext, mime, w, h, bytes, sizes, source, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
      id, ext, MIME[ext], w, h, orig.length, JSON.stringify(sizes), "admin", new Date().toISOString(),
    ]);
    return NextResponse.json({ image: { _type: "image", id, w, h, ext } });
  });
}
