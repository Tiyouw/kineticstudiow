import { NextResponse } from "next/server";
import { put, rows, sql, type Doc } from "@/cms/db";
import { afterPublish } from "@/cms/publish";
import { admin, bad, ID } from "@/cms/admin-api";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // publishing may post to Threads

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** What a post still needs before it can be published (same rules as the Studio form). */
function missing(d: Doc) {
  const m: string[] = [];
  if (!(d.title as { en?: string } | undefined)?.en?.trim()) m.push("Judul (English)");
  if (d.kind === "short") { if (!String(d.caption ?? "").trim()) m.push("Caption"); }
  else if (!(d.cover as { id?: string } | undefined)?.id) m.push("Foto sampul");
  return m;
}

/**
 * The Agenda's moves (the same as the Studio's Agenda):
 *  { action: "publishAt", id, at }  publish (or schedule, when `at` is later) the post's draft with that date; fills a free slug
 *  { action: "date", id, at }       change the date only: the live version moves at once, an open draft with it
 *  { action: "stage", id, stage }   move an unpublished post between idea / draft / ready
 */
export async function POST(req: Request) {
  return admin(req, async () => {
    const b = (await req.json().catch(() => ({}))) as { action?: string; id?: string; at?: string; stage?: string };
    if (!b.id || !ID.test(b.id) || b.id.startsWith("secrets.")) return bad("Tidak valid.");
    const [r] = await rows("id = ? and type = 'post'", [b.id]);
    if (!r) return bad("Tulisan tidak ditemukan.", 404);
    const at = b.at ? new Date(b.at) : null;
    if ((b.action === "publishAt" || b.action === "date") && (!at || isNaN(at.getTime()))) return bad("Tanggal tidak valid.");

    if (b.action === "stage") {
      if (r.published) return bad("Tulisan ini sudah terbit. Untuk menariknya dari situs, buka tulisannya lalu Tarik dari situs.");
      if (!["idea", "draft", "ready"].includes(String(b.stage))) return bad("Tahap tidak valid.");
      await put({ ...r.draft!, stage: b.stage }, { draft: true });
      return NextResponse.json({ ok: true });
    }

    if (b.action === "date") {
      const iso = at!.toISOString();
      if (r.published) await put({ ...r.published, publishedAt: iso });
      if (r.draft) await put({ ...r.draft, publishedAt: iso, ...(r.draft.stage === "idea" ? { stage: "draft" } : {}) }, { draft: true });
      if (r.published) afterPublish([r.published]);
      return NextResponse.json({ ok: true });
    }

    if (b.action === "publishAt") {
      const src = r.draft ?? r.published!;
      const need = missing(src);
      if (need.length) return bad(`Masih kurang: ${need.join(", ")}. Buka tulisannya untuk melengkapi.`);
      let slug = (src.slug as { current?: string } | undefined)?.current;
      if (src.kind !== "short" && !slug) {
        const used = new Set((await rows("type = 'post' and id != ?", [b.id])).flatMap((x) => [x.published, x.draft]).map((d) => (d?.slug as { current?: string } | undefined)?.current).filter(Boolean));
        const base = slugify(String((src.title as { en?: string }).en)) || "tulisan";
        slug = base;
        for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
      }
      const doc: Doc = { ...src, ...(slug && src.kind !== "short" ? { slug: { _type: "slug", current: slug } } : {}), publishedAt: at!.toISOString() };
      delete doc.stage;
      if (r.published && "social" in r.published) doc.social = r.published.social;
      await put(doc);
      await sql("update docs set draft = null where id = ?", [b.id]);
      afterPublish([doc]);
      return NextResponse.json({ ok: true, slug });
    }
    return bad("Aksi tidak dikenal.");
  });
}
