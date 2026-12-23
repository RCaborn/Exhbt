"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DocError, readOnServerFull } from "@/lib/doc-readers";
import { MB } from "@/lib/draft-limits";
import { drawFor, emptyHeld, isPlainPicture, materialOf, readFile, readingsOf, releaseDrawn, storeFile, type IntakeItem } from "@/lib/draft-intake";
import { drawPages } from "@/app/(app)/exhbts/new/figure";

/**
 * The files a form is drafting from (lib/draft-intake.ts), as they are read, stored and taken off again. A file is read
 * on the device as it's added, then stored. A scan or a photo waits as `consent` until the person agrees to send it to
 * the AI reader (`readOnServer`) or keeps it unread (`keepUnread`).
 */
export function useDraftIntake({ maxFileMb }: { maxFileMb: number }) {
  const [items, setItems] = useState<IntakeItem[]>([]);
  const held = useRef(emptyHeld());
  useEffect(() => {
    const drawn = held.current.pages;
    return () => drawn.forEach(releaseDrawn);
  }, []);

  const patch = (key: string, p: Partial<IntakeItem>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...p } : it)));
  /** Puts a file on the list as it stands; one already there is left alone. */
  const put = (item: IntakeItem) => setItems((l) => (l.some((x) => x.key === item.key) ? l : [...l, item]));

  async function upload(key: string, file: File) {
    patch(key, { upload: "uploading" });
    try {
      patch(key, { upload: "done", fileId: await storeFile(file) });
    } catch (e) {
      patch(key, { upload: "failed", error: e instanceof DocError ? e.message : "We couldn't upload that file. Check your connection." });
    }
  }

  /** Reads a file on the device; then stores it, unless it's already stored (a team file). */
  async function read(key: string, file: File, uploadAfter: boolean) {
    const r = await readFile(file);
    patch(key, r);
    if (uploadAfter && r.status !== "error") void upload(key, file);
    if (r.status === "ready") drawFor(held.current, key, file);
  }

  async function add(files: FileList | File[] | null) {
    for (const file of Array.from(files ?? [])) {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      if (file.size > maxFileMb * MB) {
        put({ key, file, status: "error", text: "", upload: "none", error: `Over the ${maxFileMb} MB limit for each file on your plan.` });
        continue;
      }
      put({ key, file, status: "reading", text: "", upload: "none" });
      await read(key, file, true);
    }
  }

  /** Lets a file's drawn pages go, so they can't be sent for a figure. */
  function forget(key: string) {
    const { pages, office, agreed } = held.current;
    releaseDrawn(pages.get(key));
    pages.delete(key);
    office.delete(key);
    agreed.delete(key);
  }

  async function readOnServer(it: IntakeItem) {
    patch(it.key, { status: "transcribing", error: undefined });
    const { pages, agreed } = held.current;
    // They've agreed to send the scan, to be read and to be looked at for a figure (decision 0025).
    // Its pages are drawn here, on the device, and go with the draft like any other PDF's.
    if (it.needs === "scan" && !pages.has(it.key)) pages.set(it.key, drawPages(it.file));
    // A picture they agree to send to be read is looked at for the key figure too, as the card says.
    if (it.needs === "image" && isPlainPicture(it.file)) agreed.add(it.key);
    try {
      const { text, truncated } = await readOnServerFull(it.file, "/api/files/transcribe");
      patch(it.key, { status: "ready", text, truncated });
    } catch (e) {
      patch(it.key, { status: "consent", error: e instanceof DocError ? e.message : "We couldn't read that file." });
    }
  }

  /** Not sent to be read, so not looked at for a figure either. */
  function keepUnread(it: IntakeItem) {
    forget(it.key);
    patch(it.key, { status: "ready", text: "" });
  }

  async function remove(it: IntakeItem) {
    setItems((l) => l.filter((x) => x.key !== it.key));
    forget(it.key);
    if (it.fileId && !it.kept) await fetch(`/api/files/${it.fileId}`, { method: "DELETE" }).catch(() => undefined);
  }

  // What the draft reads of each file: worked out again only when a file changes, since a long one takes a moment to cut.
  const readings = useMemo(() => readingsOf(items), [items]);
  const words = materialOf(items).reduce((n, it) => n + (readings.get(it.key)?.keptWords ?? 0), 0);
  const working = items.some((it) => it.status === "reading" || it.status === "transcribing" || it.upload === "uploading");

  return { items, held, readings, words, working, put, add, read, readOnServer, keepUnread, remove };
}
