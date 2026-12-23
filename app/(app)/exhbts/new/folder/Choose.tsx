"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { DRAFT_WITH_AI } from "@/lib/add-exhbt";
import { fromDrop, fromInput } from "@/lib/folder/pick";
import type { FolderProblemCode, Picked } from "@/lib/folder/types";
import { CHOOSE, FROM_FILES, problemLine, type Mode } from "./words";

const BOX = "folder-files";

/** The first screen: one box for the folder, or for files where a folder can't be picked. The box is one control, and its name is drawn as its button. */
export function Choose({
  back,
  free,
  recent,
  top,
  touch,
  mode,
  canFolder,
  setMode,
  problem,
  onPick,
  seeDrafts,
}: {
  back: ReactNode;
  free: ReactNode;
  recent: number;
  top: RefObject<HTMLHeadingElement | null>;
  touch: boolean;
  mode: Mode;
  canFolder: boolean;
  setMode: (mode: Mode) => void;
  problem?: { code: FolderProblemCode; file?: string };
  onPick: (files: Picked[] | Promise<Picked[]>) => void;
  seeDrafts: string;
}) {
  const dropped = useRef(false);
  const other: Mode = mode === "folder" ? "files" : "folder";

  // On a slow phone somebody can choose before the page's scripts have come. The box has their files, and nobody was told.
  useEffect(() => {
    const early = (document.getElementById(BOX) as HTMLInputElement | null)?.files;
    if (early?.length) onPick(fromInput(early));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return (
    <section className="folder-choose">
      <div className="folder-intro">
        {back}
        <h1 ref={top} tabIndex={-1} className="folder-heading">
          {CHOOSE.heading[touch ? "files" : "folder"]}
        </h1>
        <p className="folder-lead">{CHOOSE.line[mode]}</p>
        {free}
        {recent > 0 && (
          <p>
            {CHOOSE.recent(recent)}{" "}
            <a href={seeDrafts} className="link">
              {CHOOSE.see(recent)}
            </a>
          </p>
        )}
      </div>
      {problem && (
        <Notice status="error" title={problemLine(problem.code, mode, problem.file)}>
          {problem.code === "failed" && (
            <a href={DRAFT_WITH_AI} className="link">
              {FROM_FILES}
            </a>
          )}
        </Notice>
      )}
      {/* The box's own drop gives nothing useful for a folder, so the drop is read here first, and the change it then says is passed over. */}
      <div
        className="folder-box"
        onDropCapture={(e) => {
          dropped.current = true;
          setTimeout(() => (dropped.current = false));
          if (e.dataTransfer.items.length) onPick(fromDrop(e.dataTransfer.items));
        }}
      >
        <span className="folder-sheets" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <FileInput
          id={BOX}
          mode="dropzone"
          label={CHOOSE.box[mode]}
          isLabelHidden
          placeholder={CHOOSE.box[mode]}
          isMultiple
          value={null}
          onChange={(picked) => {
            if (dropped.current || !picked) return;
            const files = fromInput(Array.isArray(picked) ? picked : [picked]);
            if (files.length) onPick(files);
          }}
          {...((mode === "folder" ? { webkitdirectory: "" } : {}) as object)}
        />
        {!touch && <p className="folder-drop">{CHOOSE.drop[mode]}</p>}
      </div>
      {(other === "files" || canFolder) && (
        <div>
          <Button
            onClick={() => {
              // In the same press, or the browser won't open its window for choosing.
              flushSync(() => setMode(other));
              document.getElementById(BOX)?.click();
            }}
          >
            {CHOOSE.other[mode]}
          </Button>
        </div>
      )}
    </section>
  );
}
