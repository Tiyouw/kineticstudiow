/**
 * What the public site reads: one snapshot of every public document, cached with the "cms" tag so publishing in the
 * admin (revalidateTag("cms")) shows on the site within seconds. Private documents (Threads tokens, statistics, the
 * questionnaire) are never part of it.
 *
 * Vercel preview deployments and the admin's preview mode see drafts laid over the published versions, uncached.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { rows, type Doc } from "./db";

export const PUBLIC_WHERE = "id not like 'secrets.%' and type not in ('fatwaAnswers', 'promoDone', 'scheduleState', 'statsDay', 'threadsAuth')";

/** Branch previews (behind Vercel login) show drafts, as they did with Sanity. Production never does. */
export const PREVIEW_DRAFTS = process.env.VERCEL_ENV === "preview";

export type Snapshot = { byType: Record<string, Doc[]>; byId: Record<string, Doc> };

async function load(drafts: boolean): Promise<Snapshot> {
  const all = await rows(PUBLIC_WHERE);
  const byType: Record<string, Doc[]> = {};
  const byId: Record<string, Doc> = {};
  for (const r of all) {
    const d = drafts ? r.draft ?? r.published : r.published;
    if (!d) continue;
    (byType[r.type] ??= []).push(d);
    byId[r.id] = d;
  }
  return { byType, byId };
}

const published = unstable_cache(() => load(false), ["cms-snapshot-v1"], { tags: ["cms"], revalidate: 3600 });

/** draftMode() throws outside a request (build-time params, sitemap at build): treat that as off. */
export async function isDraft(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}

export const snapshot = cache(async (): Promise<Snapshot> => (PREVIEW_DRAFTS || (await isDraft()) ? load(true) : published()));

export const docsOf = async (type: string) => (await snapshot()).byType[type] ?? [];
export const docById = async (id: string) => (await snapshot()).byId[id] ?? null;
