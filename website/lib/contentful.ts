import { createClient, type ContentfulClientApi } from "contentful";
import { documentToHtmlString } from "@contentful/rich-text-html-renderer";
import { BLOCKS, INLINES, type Document } from "@contentful/rich-text-types";

let _client: ContentfulClientApi<undefined> | null = null;

function getClient(): ContentfulClientApi<undefined> | null {
  if (_client) return _client;
  const space = process.env.CONTENTFUL_SPACE_ID;
  const accessToken = process.env.CONTENTFUL_ACCESS_TOKEN;
  if (!space || !accessToken) return null;
  _client = createClient({ space, accessToken });
  return _client;
}

// Map app locales to Contentful locale codes
function contentfulLocale(locale?: string): string {
  if (locale === "fi") return "fi-FI";
  return "en-US";
}

/** Generic Contentful entry shape used throughout the app. */
export interface ContentfulEntry {
  sys: { id: string; [key: string]: unknown };
  fields: Record<string, unknown>;
  [key: string]: unknown;
}

/** Escape HTML special characters to prevent XSS */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  return url.startsWith("//") ? `https:${url}` : url;
}

// Each build worker shares in-flight reads across routes. Cache only the
// bounded set of published collections, never arbitrary visitor slugs.
const collections = new Map<string, {
  expires: number;
  result: Promise<ContentfulEntry[]>;
}>();

async function published(type: string, locale?: string): Promise<ContentfulEntry[]> {
  const client = getClient();
  if (!client) {
    if (process.env.VERCEL_ENV === "production") throw new Error("Missing Contentful delivery configuration");
    return [];
  }
  const language = contentfulLocale(locale);
  const key = type + ":" + language;
  const cached = collections.get(key);
  if (cached && cached.expires > Date.now()) return cached.result;
  const result = (async () => {
    const entries: ContentfulEntry[] = [];
    for (;;) {
      const page = await client.getEntries({
        content_type: type,
        locale: language,
        include: type === "author" || type === "metalesson" ? 2 : 3,
        ...(type === "coachingWeek" ? { order: ["fields.order"] as "fields.order"[] } : {}),
        limit: 100,
        skip: entries.length,
      });
      entries.push(...(page.items as unknown as ContentfulEntry[]));
      if (entries.length >= page.total) break;
      if (!page.items.length) throw new Error("Incomplete collection");
    }
    if (!entries.length && type === "lesson") throw new Error("No published lessons");
    return entries;
  })().catch(() => {
    collections.delete(key);
    throw new Error("Could not load published " + key);
  });
  collections.set(key, { expires: Date.now() + 300_000, result });
  return result;
}

export const getWeeks = (locale?: string) => published("coachingWeek", locale);
export const getLessons = (locale?: string) => published("lesson", locale);
export const getHabits = (locale?: string) => published("habit", locale);
export const getQuestionnaires = (locale?: string) => published("questionnaire", locale);
export const getMetalessons = (locale?: string) => published("metalesson", locale);

function bySlug(list: ContentfulEntry[], slug: string) {
  return list.find((entry) => entry.fields.slug === slug) ?? null;
}

export async function getWeekBySlug(slug: string, locale?: string) {
  return bySlug(await getWeeks(locale), slug);
}

export async function getLessonBySlug(slug: string, locale?: string) {
  const lessons = await getLessons(locale);
  const match = bySlug(lessons, slug);
  if (match) return match;
  const other = bySlug(await getLessons(locale === "fi" ? "en" : "fi"), slug);
  return other ? lessons.find((entry) => entry.sys.id === other.sys.id) ?? null : null;
}

export async function getHabitBySlug(slug: string, locale?: string) {
  return bySlug(await getHabits(locale), slug);
}

export async function getQuestionnaireBySlug(slug: string, locale?: string) {
  return bySlug(await getQuestionnaires(locale), slug);
}

export async function getMetalessonBySlug(slug: string, locale?: string) {
  return bySlug(await getMetalessons(locale), slug);
}

/**
 * Authors still published in Contentful but intentionally kept off the site:
 * engineers whose only writing was the archived engineering blog. Remove the
 * Contentful entries to make this list unnecessary.
 */
const HIDDEN_AUTHOR_SLUGS = new Set(["kayla-gordon", "chinh-duong"]);

function isVisibleAuthor(entry: ContentfulEntry | undefined): boolean {
  return Boolean(entry) && !HIDDEN_AUTHOR_SLUGS.has(String(entry!.fields?.slug));
}

export async function getAuthors() {
  return (await published("author")).filter(isVisibleAuthor);
}

export async function getAuthorBySlug(slug: string) {
  return bySlug(await getAuthors(), slug);
}

export async function getAllAuthorSlugs(): Promise<string[]> {
  const authors = await getAuthors();
  return authors
    .map((a: ContentfulEntry) => a.fields?.slug)
    .filter(Boolean) as string[];
}

export async function getAllWeekSlugs(): Promise<string[]> {
  const weeks = await getWeeks();
  return weeks
    .map((w: ContentfulEntry) => w.fields?.slug)
    .filter(Boolean) as string[];
}

export async function getAllLessonSlugs(
  locale?: string
): Promise<string[]> {
  const lessons = await getLessons(locale);
  return lessons
    .map((l: ContentfulEntry) => l.fields?.slug)
    .filter(Boolean) as string[];
}

export async function getAllHabitSlugs(): Promise<string[]> {
  const habits = await getHabits();
  return habits
    .map((h: ContentfulEntry) => h.fields?.slug)
    .filter(Boolean) as string[];
}

export async function getAllQuestionnaireSlugs(): Promise<string[]> {
  const questionnaires = await getQuestionnaires();
  return questionnaires
    .map((q: ContentfulEntry) => q.fields?.slug)
    .filter(Boolean) as string[];
}

/** Serialize a Contentful questionnaire entry into plain props for the client component */
export function serializeQuestionnaire(entry: ContentfulEntry | null) {
  if (!entry?.fields) return null;
  const f = entry.fields as Record<string, unknown>;

  const questions = (Array.isArray(f.questions) ? f.questions : [])
    .map((q: ContentfulEntry) => {
      if (!q?.fields) return null;
      const qf = q.fields as Record<string, unknown>;
      const answers = (Array.isArray(qf.answers) ? qf.answers : [])
        .map((a: ContentfulEntry) => {
          if (!a?.fields) return null;
          const af = a.fields as Record<string, unknown>;
          return {
            id: a.sys?.id || String(Math.random()),
            title: String(af.title ?? ""),
            score: Number(af.score) || 0,
          };
        })
        .filter((a): a is NonNullable<typeof a> => a !== null);
      if (answers.length === 0) return null;
      return {
        id: q.sys?.id || String(Math.random()),
        question: String(qf.question ?? ""),
        type: String(qf.type ?? ""),
        answers,
      };
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);

  const results = (Array.isArray(f.results) ? f.results : [])
    .map((r: ContentfulEntry) => {
      if (!r?.fields) return null;
      const rf = r.fields as Record<string, unknown>;
      const range = (rf.scoreRange as Record<string, unknown>) || {};
      return {
        id: r.sys?.id || String(Math.random()),
        title: String(rf.title ?? ""),
        scoreRange: {
          min: Number(range.lowEnd) || 0,
          max: Number(range.highEnd) || 100,
        },
        description: renderRichText(rf.description),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  return {
    title: String(f.title ?? ""),
    slug: String(f.slug ?? ""),
    description: renderRichText(f.description),
    questions,
    results,
  };
}

export interface LessonAuthor {
  name: string;
  slug: string;
}

/** Author slugs are ASCII: "Perttu Lähteenlahti" is `perttu-lahteenlahti`. */
export function slugifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * Everyone credited on a lesson. `authorCard` holds the real references (often
 * several researchers); the legacy `author` string only names one of them.
 */
export function getLessonAuthors(fields: Record<string, unknown>): LessonAuthor[] {
  const cards = (Array.isArray(fields.authorCard) ? fields.authorCard : [fields.authorCard])
    .filter((c): c is ContentfulEntry => Boolean((c as ContentfulEntry)?.fields?.name));
  if (cards.length > 0) {
    return cards.map((c) => ({
      name: String(c.fields.name),
      slug: String(c.fields.slug || slugifyName(String(c.fields.name))),
    }));
  }
  return typeof fields.author === "string" && fields.author
    ? [{ name: fields.author, slug: slugifyName(fields.author) }]
    : [];
}

interface RichTextNode {
  nodeType?: string;
  value?: string;
  content?: RichTextNode[];
}

/**
 * Flatten a rich-text document to plain prose, for meta descriptions and
 * structured data. Block boundaries become spaces so words never fuse.
 */
export function richTextToPlain(richTextDocument: unknown): string {
  const walk = (node: RichTextNode | undefined): string => {
    if (!node) return "";
    if (typeof node.value === "string") return node.value;
    const inner = (node.content ?? []).map(walk).join("");
    return node.nodeType?.startsWith("heading") ? "" : `${inner} `;
  };
  return walk(richTextDocument as RichTextNode).replace(/\s+/g, " ").trim();
}

/**
 * Lesson slugs are localised, so the Finnish twin of `/coaching/lessons/a` is
 * not `/fi/coaching/lessons/a`. Returns both slugs for one entry.
 */
export async function getLessonSlugsById(entryId: string) {
  const slug = (entries: ContentfulEntry[]) =>
    entries.find((entry) => entry.sys.id === entryId)?.fields.slug as string | undefined;
  const [en, fi] = await Promise.all([getLessons("en"), getLessons("fi")]);
  return { en: slug(en), fi: slug(fi) };
}

export function renderRichText(richTextDocument: unknown): string {
  if (!richTextDocument) return "";
  try {
    return documentToHtmlString(richTextDocument as Document, {
      renderNode: {
        [BLOCKS.EMBEDDED_ASSET]: (node) => {
          const url = node.data?.target?.fields?.file?.url;
          const title = node.data?.target?.fields?.title || "";
          if (!url) return "";
          const src = url.startsWith("//") ? `https:${url}` : url;
          return `<img src="${escapeHtml(src)}" alt="${escapeHtml(title)}" class="rounded-lg my-6 max-w-full" loading="lazy" />`;
        },
        [INLINES.HYPERLINK]: (node) => {
          const url = node.data?.uri || "#";
          const text = node.content
            ?.map((c: { value?: string }) => c.value || "")
            .join("");
          return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="text-brand-blue hover:underline">${escapeHtml(text)}</a>`;
        },
      },
    });
  } catch {
    return "";
  }
}
