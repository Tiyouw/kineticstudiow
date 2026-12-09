/** Images in Kinetic's store: original at img/<id>/orig.<ext>, WebP at img/<id>/w<N>.webp, a JPEG at img/<id>/j1440.jpg. */
export const MEDIA = (process.env.NEXT_PUBLIC_MEDIA_URL || "https://kinetic-api.tio-rmx.workers.dev").replace(/\/$/, "");
export const SIZES = [480, 960, 1600];

export type Img = { _type: "image"; id: string; w: number; h: number; ext: string; hotspot?: { x: number; y: number }; crop?: unknown; alt?: string; _key?: string };

export const isImg = (v: unknown): v is Img => !!v && typeof v === "object" && (v as Img)._type === "image" && typeof (v as Img).id === "string";

/** The WebP widths made for an original `w` wide (same rule as the upload and the migration). */
export function sizesFor(w: number) {
  const out: number[] = [];
  for (const n of SIZES) {
    if (n > w && out.length) break;
    out.push(Math.min(n, w));
  }
  return out;
}

/** A WebP URL at least `want` wide when there is one (else the largest). `?ow=` carries the original width for srcset. */
export function imageUrl(img: unknown, want = 1400): string | null {
  if (!isImg(img)) return null;
  const s = sizesFor(img.w);
  const n = s.find((x) => x >= want) ?? s[s.length - 1];
  return `${MEDIA}/img/${img.id}/w${n}.webp?ow=${img.w}`;
}

export const jpgUrl = (img: unknown) => (isImg(img) ? `${MEDIA}/img/${img.id}/j1440.jpg` : null);
export const origUrl = (img: unknown) => (isImg(img) ? `${MEDIA}/img/${img.id}/orig.${img.ext}` : null);

/** From a URL made by imageUrl back to its id and original width (for srcset). */
export function parseMediaUrl(src: string) {
  const m = src.match(/\/img\/([^/]+)\/w\d+\.webp\?ow=(\d+)/);
  return m && src.startsWith(MEDIA) ? { id: m[1], ow: Number(m[2]) } : null;
}

/** Any of our WebP URLs as the share JPEG, for places that can't take WebP (OG images, Threads). */
export const toJpg = (src: string) => src.replace(/\/w\d+\.webp(\?.*)?$/, "/j1440.jpg");
