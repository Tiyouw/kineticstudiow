"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef } from "react";

/**
 * A small rich-text editor for Journal bodies. It reads and writes Portable Text blocks (what the site renders and
 * the old posts are stored in): paragraphs, h2/h3, quotes, bullet/number lists; bold, italic, links.
 */
type Span = { _type: "span"; _key: string; text: string; marks: string[] };
type Block = { _type: "block"; _key: string; style: string; listItem?: "bullet" | "number"; level?: number; children: Span[]; markDefs: { _key: string; _type: "link"; href: string }[] };

let n = 0;
const k = () => `b${Date.now().toString(36)}${(n++).toString(36)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function ptToHtml(blocks: any[] | undefined): string {
  const out: string[] = [];
  const list = blocks ?? [];
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b?._type !== "block") continue;
    const defs = new Map((b.markDefs ?? []).map((m: any) => [m._key, m]));
    const inner = (b.children ?? []).map((s: any) => {
      let h = esc(String(s.text ?? "")).replace(/\n/g, "<br>");
      for (const m of s.marks ?? []) {
        if (m === "strong") h = `<strong>${h}</strong>`;
        else if (m === "em") h = `<em>${h}</em>`;
        else { const d: any = defs.get(m); if (d?.href) h = `<a href="${esc(d.href)}">${h}</a>`; }
      }
      return h;
    }).join("") || "<br>";
    if (b.listItem) {
      const tag = b.listItem === "number" ? "ol" : "ul";
      const items = [`<li>${inner}</li>`];
      while (list[i + 1]?._type === "block" && list[i + 1].listItem === b.listItem) {
        i++;
        const nb = list[i];
        const nd = new Map((nb.markDefs ?? []).map((m: any) => [m._key, m]));
        items.push(`<li>${(nb.children ?? []).map((s: any) => { let h = esc(String(s.text ?? "")); for (const m of s.marks ?? []) { if (m === "strong") h = `<strong>${h}</strong>`; else if (m === "em") h = `<em>${h}</em>`; else { const d: any = nd.get(m); if (d?.href) h = `<a href="${esc(d.href)}">${h}</a>`; } } return h; }).join("")}</li>`);
      }
      out.push(`<${tag}>${items.join("")}</${tag}>`);
    } else {
      const tag = b.style === "h2" || b.style === "h3" ? b.style : b.style === "blockquote" ? "blockquote" : "p";
      out.push(`<${tag}>${inner}</${tag}>`);
    }
  }
  return out.join("") || "<p><br></p>";
}

function inline(node: Node, marks: string[], defs: Block["markDefs"], spans: Span[]) {
  if (node.nodeType === Node.TEXT_NODE) {
    const t = node.textContent ?? "";
    if (t) spans.push({ _type: "span", _key: k(), text: t, marks: [...marks] });
    return;
  }
  if (!(node instanceof HTMLElement)) return;
  const tag = node.tagName.toLowerCase();
  if (tag === "br") { spans.push({ _type: "span", _key: k(), text: "\n", marks: [...marks] }); return; }
  let m = marks;
  if (tag === "b" || tag === "strong" || node.style.fontWeight === "bold" || Number(node.style.fontWeight) >= 600) m = [...m, "strong"];
  if (tag === "i" || tag === "em" || node.style.fontStyle === "italic") m = [...m, "em"];
  if (tag === "a" && node.getAttribute("href")) {
    const key = k();
    defs.push({ _key: key, _type: "link", href: node.getAttribute("href")! });
    m = [...m, key];
  }
  node.childNodes.forEach((c) => inline(c, Array.from(new Set(m)), defs, spans));
}

function block(el: Node, style: string, listItem?: "bullet" | "number"): Block | null {
  const defs: Block["markDefs"] = [];
  const spans: Span[] = [];
  inline(el, [], defs, spans);
  // trim a trailing line break the browser leaves in empty paragraphs
  while (spans.length && spans[spans.length - 1].text === "\n") spans.pop();
  if (!spans.length && !listItem) return null;
  return { _type: "block", _key: k(), style, ...(listItem ? { listItem, level: 1 } : {}), children: spans.length ? spans : [{ _type: "span", _key: k(), text: "", marks: [] }], markDefs: defs };
}

export function htmlToPt(root: HTMLElement): Block[] {
  const out: Block[] = [];
  let loose: Node[] = [];
  const flush = () => {
    if (!loose.length) return;
    const w = document.createElement("p");
    loose.forEach((x) => w.appendChild(x.cloneNode(true)));
    const b = block(w, "normal");
    if (b) out.push(b);
    loose = [];
  };
  root.childNodes.forEach((c) => {
    if (!(c instanceof HTMLElement) || ["b", "strong", "i", "em", "a", "span", "br"].includes(c.tagName.toLowerCase())) { loose.push(c); return; }
    flush();
    const tag = c.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      c.querySelectorAll(":scope > li").forEach((li) => { const b = block(li, "normal", tag === "ol" ? "number" : "bullet"); if (b) out.push(b); });
    } else {
      const b = block(c, tag === "h2" || tag === "h3" ? tag : tag === "blockquote" ? "blockquote" : "normal");
      if (b) out.push(b);
    }
  });
  flush();
  return out;
}

export default function RichEditor({ value, onChange, label }: { value: any[] | undefined; onChange: (v: Block[]) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (ref.current && first.current) { ref.current.innerHTML = ptToHtml(value); first.current = false; }
  }, [value]);
  const cmd = (c: string, v?: string) => { document.execCommand(c, false, v); ref.current?.focus(); emit(); };
  const emit = () => { if (ref.current) onChange(htmlToPt(ref.current)); };
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className="rte-bar" role="toolbar" aria-label={`${label}: format`}>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("bold")} aria-label="Tebal"><b>B</b></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("italic")} aria-label="Miring"><i>I</i></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { const u = window.prompt("Link (https://...)"); if (u) cmd("createLink", u); }} aria-label="Link">Link</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "h2")} aria-label="Subjudul">H2</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "h3")} aria-label="Subjudul kecil">H3</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "p")} aria-label="Paragraf">P</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "blockquote")} aria-label="Kutipan">&ldquo;</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("insertUnorderedList")} aria-label="Daftar titik">•</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("insertOrderedList")} aria-label="Daftar nomor">1.</button>
      </div>
      <div ref={ref} className="rte" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label} onInput={emit} onBlur={emit} />
    </div>
  );
}
