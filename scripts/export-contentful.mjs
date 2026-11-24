#!/usr/bin/env node
/**
 * Exports the 4-week coaching program from Contentful into the bundled
 * content file the app ships with.
 *
 * Usage:
 *   CONTENTFUL_SPACE=xxx CONTENTFUL_ACCESS_TOKEN=yyy node scripts/export-contentful.mjs
 *
 * Fetches entries of content type `coachingWeek` (with their linked lessons,
 * include=2) for the en-US and fi-FI locales and writes them to
 * src/data/coaching-content.json in the shape the app expects:
 *
 * {
 *   version: 1,
 *   weeks: [{ slug, order, title: {en,fi}, intro: {en,fi}, lessons: [{
 *     slug, title: {en,fi}, keywords, readingTimeMinutes, content: {en,fi}
 *   }] }]
 * }
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "..", "src", "data", "coaching-content.json");

const CONTENT_TYPE = "coachingWeek";
const LOCALES = { en: "en-US", fi: "fi-FI" };
const WORDS_PER_MINUTE = 200;

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------
const space = process.env.CONTENTFUL_SPACE;
const accessToken = process.env.CONTENTFUL_ACCESS_TOKEN;

if (!space || !accessToken) {
  console.error(
    "Error: missing Contentful credentials.\n" +
      "Set both environment variables before running this script:\n" +
      "  CONTENTFUL_SPACE         your Contentful space ID\n" +
      "  CONTENTFUL_ACCESS_TOKEN  a Content Delivery API access token\n\n" +
      "Example:\n" +
      "  CONTENTFUL_SPACE=abc123 CONTENTFUL_ACCESS_TOKEN=xyz789 node scripts/export-contentful.mjs"
  );
  process.exit(1);
}

// Imported dynamically so the env check above runs (and errors clearly)
// even when dependencies are not installed yet.
let createClient;
try {
  ({ createClient } = await import("contentful"));
} catch {
  console.error(
    "Error: the 'contentful' package is not installed. Run your package manager's install first."
  );
  process.exit(1);
}

const client = createClient({ space, accessToken });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Returns the first defined value among `fields[name]` for the given
 * candidate names. Warns when nothing is found — the old space's field
 * names may differ slightly, so the candidates cover the known variants.
 */
function pickField(fields, names, context) {
  for (const name of names) {
    const value = fields?.[name];
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  console.warn(
    `[export-contentful] Missing field (tried: ${names.join(", ")}) on ${context}`
  );
  return undefined;
}

/** Recursively extracts the plain text of a Contentful rich-text node. */
function richTextToPlain(node) {
  if (!node || typeof node !== "object") return "";
  if (node.nodeType === "text") return node.value || "";
  if (!Array.isArray(node.content)) return "";
  return node.content.map(richTextToPlain).join(" ");
}

/** Reading time from rich text at 200 wpm, rounded up, minimum 1 minute. */
function readingTimeMinutes(richTextDoc) {
  const words = richTextToPlain(richTextDoc).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** CDN URL for an asset, protocol fixed, resized for phones. */
function assetUrl(asset, width = 1200) {
  const file = asset?.fields?.file;
  if (!file?.url) return undefined;
  const url = file.url.startsWith("//") ? `https:${file.url}` : file.url;
  if (file.contentType === "image/svg+xml") return url;
  return `${url}?w=${width}&fm=jpg&q=75`;
}

function assetDimensions(asset) {
  const image = asset?.fields?.file?.details?.image;
  return image ? { width: image.width, height: image.height } : {};
}

/**
 * Deep-copies a rich-text tree keeping only what the app renders.
 * Embedded assets are flattened to { url, width, height, description };
 * embedded entries and unresolved links are dropped. This also slims the
 * bundle: raw nodes carry full sys metadata we never use.
 */
function sanitizeRichText(node) {
  if (!node || typeof node !== "object") return null;
  if (node.nodeType === "text") {
    return { nodeType: "text", value: node.value ?? "", marks: node.marks ?? [] };
  }
  if (node.nodeType === "embedded-asset-block") {
    const target = node.data?.target;
    const url = assetUrl(target);
    if (!url) return null;
    return {
      nodeType: "embedded-asset-block",
      data: {
        uri: url,
        ...assetDimensions(target),
        description: target?.fields?.description ?? target?.fields?.title ?? ""
      }
    };
  }
  if (node.nodeType?.startsWith("embedded-entry")) return null;
  const out = { nodeType: node.nodeType };
  if (node.data?.uri) out.data = { uri: node.data.uri };
  if (Array.isArray(node.content)) {
    out.content = node.content.map(sanitizeRichText).filter(Boolean);
  }
  return out;
}

function sanitizeDoc(doc) {
  const clean = doc ? sanitizeRichText(doc) : null;
  return clean ?? { nodeType: "document", content: [] };
}

/**
 * Maps a resolved questionnaire entry (en) with its fi counterpart into the
 * bundled shape. Questions/answers/results are matched by entry id.
 */
function mapQuestionnaire(enQ, fiQ, context) {
  if (!isResolvedEntry(enQ)) return null;
  const fiFields = fiQ?.fields ?? {};
  const fiQuestionById = new Map(
    (fiFields.questions ?? []).filter(isResolvedEntry).map((q) => [q.sys.id, q])
  );
  const fiResultById = new Map(
    (fiFields.results ?? []).filter(isResolvedEntry).map((r) => [r.sys.id, r])
  );

  const questions = (enQ.fields.questions ?? [])
    .filter(isResolvedEntry)
    .map((question) => {
      const fiQuestion = fiQuestionById.get(question.sys.id);
      const fiAnswerById = new Map(
        (fiQuestion?.fields?.answers ?? [])
          .filter(isResolvedEntry)
          .map((a) => [a.sys.id, a])
      );
      const answers = (question.fields.answers ?? [])
        .filter(isResolvedEntry)
        .filter((a) => a.sys.contentType?.sys?.id === "answer")
        .map((answer) => ({
          id: answer.sys.id,
          title: {
            en: answer.fields.title ?? "",
            fi: fiAnswerById.get(answer.sys.id)?.fields?.title ?? answer.fields.title ?? ""
          },
          score: typeof answer.fields.score === "number" ? answer.fields.score : 0
        }));
      return {
        id: question.sys.id,
        question: {
          en: question.fields.question ?? question.fields.title ?? "",
          fi: fiQuestion?.fields?.question ?? question.fields.question ?? ""
        },
        answers
      };
    })
    .filter((q) => q.answers.length > 0);

  if (questions.length === 0) {
    console.warn(`[export-contentful] Questionnaire without usable questions in ${context}`);
    return null;
  }

  const results = (enQ.fields.results ?? [])
    .filter(isResolvedEntry)
    .map((result) => {
      const fiResult = fiResultById.get(result.sys.id);
      return {
        title: {
          en: result.fields.title ?? "",
          fi: fiResult?.fields?.title ?? result.fields.title ?? ""
        },
        lowEnd: result.fields.scoreRange?.lowEnd ?? 0,
        highEnd: result.fields.scoreRange?.highEnd ?? 100,
        description: {
          en: sanitizeDoc(result.fields.description),
          fi: sanitizeDoc(fiResult?.fields?.description ?? result.fields.description)
        }
      };
    })
    .sort((a, b) => a.lowEnd - b.lowEnd);

  return {
    title: { en: enQ.fields.title ?? "", fi: fiQ?.fields?.title ?? enQ.fields.title ?? "" },
    questions,
    results
  };
}

/** True for a resolved Contentful entry (as opposed to an unresolved link). */
function isResolvedEntry(item) {
  return Boolean(item?.sys?.id) && Boolean(item.fields);
}

async function fetchWeeks(locale) {
  const response = await client.getEntries({
    content_type: CONTENT_TYPE,
    include: 6,
    locale,
    limit: 100,
  });
  if (response.total > response.items.length) {
    console.warn(
      `[export-contentful] Space has ${response.total} ${CONTENT_TYPE} entries but only ` +
        `${response.items.length} were fetched (locale ${locale}). Increase the limit or add paging.`
    );
  }
  return response.items;
}

// ---------------------------------------------------------------------------
// Mapping
// ---------------------------------------------------------------------------

function mapLesson(enEntry, fiById, weekContext) {
  const id = enEntry.sys.id;
  const context = `lesson ${id} (${weekContext})`;
  const enFields = enEntry.fields ?? {};
  const fiFields = fiById.get(id)?.fields ?? {};
  if (!fiById.has(id)) {
    console.warn(`[export-contentful] No fi-FI version found for ${context}`);
  }

  const slug = pickField(enFields, ["slug"], context);
  const titleEn = pickField(enFields, ["title", "lessonName"], `${context} [en title]`);
  const titleFi = pickField(fiFields, ["title", "lessonName"], `${context} [fi title]`);
  const keywords = pickField(enFields, ["keywords"], `${context} [keywords]`);
  const contentEn = pickField(enFields, ["content", "lessonContent"], `${context} [en content]`);
  const contentFi = pickField(fiFields, ["content", "lessonContent"], `${context} [fi content]`);

  const addEn = enFields.additionalInformation;
  const addFi = fiFields.additionalInformation;
  const questionnaire = enFields.questionnaire
    ? mapQuestionnaire(enFields.questionnaire, fiFields.questionnaire, context)
    : null;

  return {
    slug: slug ?? id,
    title: { en: titleEn ?? "", fi: titleFi ?? titleEn ?? "" },
    keywords: Array.isArray(keywords) ? keywords : [],
    readingTimeMinutes: readingTimeMinutes(contentEn ?? contentFi),
    coverUrl: assetUrl(enFields.cover, 1200) ?? null,
    content: {
      en: sanitizeDoc(contentEn),
      fi: sanitizeDoc(contentFi ?? contentEn),
    },
    additionalInformation: addEn
      ? { en: sanitizeDoc(addEn), fi: sanitizeDoc(addFi ?? addEn) }
      : null,
    questionnaire,
  };
}

function mapWeek(enEntry, fiWeekById, fiLessonById) {
  const id = enEntry.sys.id;
  const enFields = enEntry.fields ?? {};
  const fiFields = fiWeekById.get(id)?.fields ?? {};
  if (!fiWeekById.has(id)) {
    console.warn(`[export-contentful] No fi-FI version found for week ${id}`);
  }

  const slug = pickField(enFields, ["slug"], `week ${id}`);
  const context = `week ${slug ?? id}`;
  const order = pickField(enFields, ["order", "weekNumber"], `${context} [order]`);
  const titleEn = pickField(enFields, ["title", "weekName", "weekTitle"], `${context} [en title]`);
  const titleFi = pickField(fiFields, ["title", "weekName", "weekTitle"], `${context} [fi title]`);
  const introEn = pickField(enFields, ["intro", "weekDescription"], `${context} [en intro]`);
  const introFi = pickField(fiFields, ["intro", "weekDescription"], `${context} [fi intro]`);

  const enLessons = pickField(enFields, ["lessons"], `${context} [lessons]`) ?? [];
  const lessons = [];
  for (const lessonEntry of enLessons) {
    if (!isResolvedEntry(lessonEntry)) {
      console.warn(
        `[export-contentful] Skipping unresolved or empty lesson link in ${context}` +
          (lessonEntry?.sys?.id ? ` (id ${lessonEntry.sys.id})` : "")
      );
      continue;
    }
    lessons.push(mapLesson(lessonEntry, fiLessonById, context));
  }

  return {
    slug: slug ?? id,
    order: typeof order === "number" ? order : Number(order) || 0,
    title: { en: titleEn ?? "", fi: titleFi ?? titleEn ?? "" },
    intro: { en: introEn ?? "", fi: introFi ?? introEn ?? "" },
    coverUrl: assetUrl(enFields.coverPhoto, 1200) ?? null,
    lessons,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log(`Fetching ${CONTENT_TYPE} entries from space ${space}...`);

  const [enWeeks, fiWeeks] = await Promise.all([
    fetchWeeks(LOCALES.en),
    fetchWeeks(LOCALES.fi),
  ]);

  if (enWeeks.length === 0) {
    console.error(
      `Error: no ${CONTENT_TYPE} entries found for locale ${LOCALES.en}. ` +
        "Check the space ID, the access token, and the content type ID."
    );
    process.exit(1);
  }

  const fiWeekById = new Map(fiWeeks.map((entry) => [entry.sys.id, entry]));
  const fiLessonById = new Map();
  for (const week of fiWeeks) {
    for (const lesson of week.fields?.lessons ?? []) {
      if (isResolvedEntry(lesson)) fiLessonById.set(lesson.sys.id, lesson);
    }
  }

  const weeks = enWeeks
    .map((entry) => mapWeek(entry, fiWeekById, fiLessonById))
    .sort((a, b) => a.order - b.order);

  const data = { version: 2, weeks };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(data, null, 2) + "\n");

  const lessonCount = weeks.reduce((sum, week) => sum + week.lessons.length, 0);
  console.log(
    `Done: exported ${weeks.length} weeks, ${lessonCount} lessons to ${path.relative(process.cwd(), OUT_PATH)}`
  );
}

main().catch((error) => {
  console.error("Export failed:", error.message ?? error);
  process.exit(1);
});
