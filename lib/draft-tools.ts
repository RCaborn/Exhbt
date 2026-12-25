import "server-only";
import { devBlobs, devStorageEnabled } from "./files";
import { readAiVersion, type AiVersion } from "./exhbt/draft-blocks";
import { deleteFile } from "./uploads";
import { getStore, isGraphRowsFile, isSupabaseConfigured, supabaseAdmin, type StoredFile } from "./store";

/**
 * What an exhbt keeps from its draft so the AI can help later (docs/phase-2.md section 6):
 *
 *   - the source text the draft was made from (text/plain), so "Rewrite" has the facts;
 *   - the latest AI version of each block (application/json), so "Back to the AI version" works.
 *
 * Both are ordinary private files: `exhbt_files` rows of kind `source` in the private `sources`
 * bucket, attached to the exhbt, so deleting the exhbt removes them (deleteExhbtWithFiles in
 * lib/uploads.ts removes everything attached; the rows also cascade). They are never read by the portfolio.
 * Nothing here is shown on a public page.
 *
 * TODO(retention): section 5 promises source material is kept for 30 days only. There is no
 * scheduler yet, so nothing expires these files. When one exists (a Worker cron), delete
 * kind = 'source' files older than 30 days; rewrites then refuse ("the source has expired")
 * and the editor already hides the rewrite controls when there is no source.
 */

const SOURCE_NAME = "draft-source.txt";
const AI_NAME = "ai-version.json";
/** What the AI has answered about a graph whose page may have been left (holdAnswer, lib/graph-planning.ts). */
const GRAPH_NAME = "graph-answers.json";
const OURS: readonly (string | undefined)[] = [SOURCE_NAME, AI_NAME, GRAPH_NAME];
const bytesOf = (s: string) => new TextEncoder().encode(s);
const nameOf = (f: StoredFile) => f.path.split("/").pop();

async function putObject(file: StoredFile, bytes: Uint8Array): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await supabaseAdmin().storage.from(file.bucket).upload(file.path, bytes, { contentType: file.mime, upsert: true });
    if (error) throw new Error(`storage upload failed: ${error.message}`);
  } else if (devStorageEnabled()) {
    devBlobs().set(file.id, bytes);
  } else {
    throw new Error("File storage isn't set up.");
  }
}

async function getObject(file: StoredFile): Promise<string | null> {
  if (isSupabaseConfigured()) {
    const { data, error } = await supabaseAdmin().storage.from(file.bucket).download(file.path);
    return error || !data ? null : await data.text();
  }
  const blob = devStorageEnabled() ? devBlobs().get(file.id) : undefined;
  return blob ? new TextDecoder().decode(blob) : null;
}

/**
 * One of the app's own helper files above, or a graph's rows (lib/store.ts), not something the person uploaded.
 * Teammates are never given these (lib/team.ts): the source text includes the owner's own notes, and a teammate's
 * own project starts with no graph to draw the rows on.
 */
export const isDraftHelperFile = (f: StoredFile) => isGraphRowsFile(f) || (f.kind === "source" && OURS.includes(nameOf(f)));

const every = async (userId: string, exhbtId: string, name: string): Promise<StoredFile[]> =>
  (await getStore().listFiles(userId, exhbtId)).filter((f) => f.kind === "source" && nameOf(f) === name);
const find = async (userId: string, exhbtId: string, name: string): Promise<StoredFile | undefined> => (await every(userId, exhbtId, name))[0];

/** Writes (or replaces) one of the exhbt's private draft files. Replacing makes a new record, so sizes stay true. */
async function write(userId: string, exhbtId: string, name: string, mime: string, body: string): Promise<void> {
  const old = await every(userId, exhbtId, name);
  const bytes = bytesOf(body);
  const id = crypto.randomUUID();
  const file: StoredFile = { id, userId, bucket: "sources", path: `${userId}/${id}/${name}`, mime, bytes: bytes.length, kind: "source" };
  await getStore().createFile({ ...file, exhbtId });
  try {
    await putObject(file, bytes);
  } catch (e) {
    await getStore().deleteFile(id, userId);
    throw e;
  }
  for (const f of old) await deleteFile(userId, f.id);
}

export async function saveDraftSource(userId: string, exhbtId: string, text: string): Promise<void> {
  if (text.trim()) await write(userId, exhbtId, SOURCE_NAME, "text/plain", text);
}

/** The text the exhbt was drafted from, or null (started from scratch, deleted, or expired). */
export async function loadDraftSource(userId: string, exhbtId: string): Promise<string | null> {
  const f = await find(userId, exhbtId, SOURCE_NAME);
  return f ? getObject(f) : null;
}

export async function saveAiVersion(userId: string, exhbtId: string, v: AiVersion): Promise<void> {
  await write(userId, exhbtId, AI_NAME, "application/json", JSON.stringify(v));
}

const isJsonObject = (raw: string): boolean => {
  try {
    const v = JSON.parse(raw) as unknown;
    return typeof v === "object" && v !== null;
  } catch {
    return false;
  }
};

/**
 * The exhbt's AI version, as readAiVersion reads it: its graphs come back with it, so a load, change and save keeps them.
 * `unread`: there is one and it couldn't be read just now, so this is the empty version. Never save over that one.
 */
export async function loadAiVersion(userId: string, exhbtId: string): Promise<AiVersion & { unread?: true }> {
  const f = await find(userId, exhbtId, AI_NAME);
  const raw = f ? await getObject(f) : null;
  return { ...readAiVersion(raw), ...(f && (raw === null || !isJsonObject(raw)) ? { unread: true as const } : {}) };
}

/** The AI's answers about one draft's graph, by step. */
export type GraphAnswers = { draft: string; answers: Record<string, unknown> };
export const saveGraphAnswers = (userId: string, exhbtId: string, kept: GraphAnswers): Promise<void> => write(userId, exhbtId, GRAPH_NAME, "application/json", JSON.stringify(kept));
export async function loadGraphAnswers(userId: string, exhbtId: string): Promise<GraphAnswers | null> {
  const f = await find(userId, exhbtId, GRAPH_NAME), raw = f && (await getObject(f));
  if (!raw || !isJsonObject(raw)) return null;
  const kept = JSON.parse(raw) as Partial<GraphAnswers>;
  return typeof kept.draft === "string" && kept.answers && typeof kept.answers === "object" ? { draft: kept.draft, answers: kept.answers } : null;
}
/** The graph is made, or there is none: its answers go. */
export async function dropGraphAnswers(userId: string, exhbtId: string): Promise<void> {
  for (const f of await every(userId, exhbtId, GRAPH_NAME)) await deleteFile(userId, f.id);
}

/** Keeps what to ask the person when no graph could be drawn (decision 0046). False when there is no AI version to keep it with, or it can't be read just now. */
export async function keepGraphQuestion(userId: string, exhbtId: string, graphQuestion: string): Promise<boolean> {
  const { unread, ...kept } = await loadAiVersion(userId, exhbtId);
  if (unread || !(await find(userId, exhbtId, AI_NAME))) return false;
  await saveAiVersion(userId, exhbtId, { ...kept, graphQuestion });
  return true;
}
