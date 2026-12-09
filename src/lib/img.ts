import { MEDIA, parseMediaUrl, sizesFor } from "@/cms/image";

/**
 * Responsive <img> attributes. `sizes` is how wide the image shows on screen (CSS px);
 * the browser then fetches the smallest file that stays sharp on the device.
 *
 * - Brand PNGs in /assets have WebP twins: x.webp (full size) and x-450.webp.
 *   The PNGs stay for share cards and JSON-LD, which need PNG.
 * - CMS images (our R2 media) come as WebP in fixed widths (cms/image SIZES); `?ow=` in the URL is the original's
 *   width, so only the widths that exist are offered.
 *
 * Only for images whose CSS sets their width or height (hero art, wordmarks, the product
 * picture). With srcset the browser derives the image's natural size from `sizes`, so an
 * image sized by its natural size (tiles, tickets, thumbnails: max-height + width:auto)
 * would render at a different size. Those keep their plain src.
 */
export function img(src: string, sizes: string): { src: string; srcSet?: string; sizes?: string } {
  if (src.startsWith("/assets/") && src.endsWith(".png")) {
    const base = src.slice(0, -4);
    return { src: `${base}.webp`, srcSet: `${base}-450.webp 450w, ${base}.webp 900w`, sizes };
  }
  const m = parseMediaUrl(src);
  if (m) {
    const widths = sizesFor(m.ow);
    const at = (w: number) => `${MEDIA}/img/${m.id}/w${w}.webp?ow=${m.ow}`;
    return { src: at(widths.find((w) => w >= 800) ?? widths[widths.length - 1]), srcSet: widths.map((w) => `${at(w)} ${w}w`).join(", "), sizes };
  }
  return { src };
}
