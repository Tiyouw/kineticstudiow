/**
 * Renders Journal body text (Portable Text blocks: paragraphs, h2/h3, quotes, bullet/number lists; bold, italic,
 * links). The same format the admin's editor writes and the old posts were stored in.
 */
import type { ReactNode } from "react";
import { SITE_URL } from "@/lib/site";

type Span = { _type: "span"; _key?: string; text: string; marks?: string[] };
type MarkDef = { _key: string; _type: string; href?: string };
export type Block = { _type: string; _key?: string; style?: string; listItem?: "bullet" | "number"; level?: number; children?: Span[]; markDefs?: MarkDef[] };

function spans(b: Block): ReactNode[] {
  const defs = new Map((b.markDefs ?? []).map((m) => [m._key, m]));
  return (b.children ?? []).map((s, i) => {
    let node: ReactNode = s.text;
    // newlines inside a paragraph (shift+enter) stay line breaks
    if (typeof node === "string" && node.includes("\n")) node = node.split("\n").flatMap((t, j) => (j ? [<br key={j} />, t] : [t]));
    for (const m of s.marks ?? []) {
      if (m === "strong") node = <strong>{node}</strong>;
      else if (m === "em") node = <em>{node}</em>;
      else {
        const d = defs.get(m);
        if (d?._type === "link" && d.href) {
          const external = /^https?:\/\//.test(d.href) && !d.href.startsWith(SITE_URL);
          node = <a href={d.href} {...(external ? { target: "_blank", rel: "noopener" } : {})}>{node}</a>;
        }
      }
    }
    return <span key={s._key ?? i}>{node}</span>;
  });
}

function one(b: Block, key: string | number) {
  const c = spans(b);
  switch (b.style) {
    case "h2": return <h2 key={key}>{c}</h2>;
    case "h3": return <h3 key={key}>{c}</h3>;
    case "blockquote": return <blockquote key={key}>{c}</blockquote>;
    default: return <p key={key}>{c}</p>;
  }
}

export default function RichText({ value }: { value: Block[] }) {
  const out: ReactNode[] = [];
  for (let i = 0; i < value.length; i++) {
    const b = value[i];
    if (b._type !== "block") continue;
    if (b.listItem) {
      const kind = b.listItem;
      const items: ReactNode[] = [];
      while (i < value.length && value[i]._type === "block" && value[i].listItem === kind) {
        items.push(<li key={value[i]._key ?? i}>{spans(value[i])}</li>);
        i++;
      }
      i--;
      out.push(kind === "number" ? <ol key={`l${i}`}>{items}</ol> : <ul key={`l${i}`}>{items}</ul>);
    } else out.push(one(b, b._key ?? i));
  }
  return <>{out}</>;
}
