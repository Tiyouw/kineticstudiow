import { createIfMissing, getDoc, patch } from "@/cms/db";
import type { Answer } from "./fatwaQuestions";

/** Server-only helpers for Fatwa's questionnaire (a private document in Kinetic's store). */
export const FATWA_DOC = "fatwaAnswers";

/** The link /q/<FATWA_Q_TOKEN> is the only key to the questionnaire. */
export const validToken = (t: unknown) => {
  const want = process.env.FATWA_Q_TOKEN;
  return !!want && typeof t === "string" && t === want;
};

export async function readAnswers(): Promise<Record<string, Answer>> {
  const doc = await getDoc(FATWA_DOC);
  return (doc?.answers as Record<string, Answer> | undefined) ?? {};
}

export async function saveAnswer(key: string, a: Answer | null) {
  await createIfMissing({ _id: FATWA_DOC, _type: FATWA_DOC });
  await patch(FATWA_DOC, (d) => {
    const answers = { ...((d.answers as Record<string, Answer>) ?? {}) };
    if (a) answers[key] = a;
    else delete answers[key];
    d.answers = answers;
    d.updatedAt = new Date().toISOString();
  });
}
