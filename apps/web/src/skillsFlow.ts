// The prompt library (task A03-donkey561; renamed from "AI Skills" in A03-cape056).
// The dialog shows whatever the list contains. A prompt's words are a map of language to
// text. The interface language is used when that text is there; otherwise English;
// otherwise the first text the list gives.

/** One skill as the desktop command returns it. Maps may hold languages this app does not speak. */
export interface Skill {
  id: string;
  title: Record<string, string>;
  summary: Record<string, string>;
  prompt: Record<string, string>;
}

/** Where the list came from. `skills` is null when neither the web nor the saved copy could be read. */
export interface SkillsRead {
  skills: Skill[] | null;
  updated: string | null;
  /** `online`, `cache` or `none`. */
  from: string;
  /** `fetch` or `format`; null when the list was just read from the web. */
  failed: string | null;
}

/** The text of `fields` in `language`, then English, then whichever text is there. */
export function textFor(fields: Record<string, string> | undefined, language: string): string {
  if (!fields) return "";
  const own = fields[language];
  if (typeof own === "string" && own.trim() !== "") return own;
  const english = fields.en;
  if (typeof english === "string" && english.trim() !== "") return english;
  for (const value of Object.values(fields)) {
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return "";
}
