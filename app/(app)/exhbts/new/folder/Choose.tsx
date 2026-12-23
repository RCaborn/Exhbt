"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { DRAFT_WITH_AI } from "@/lib/add-exhbt";
import { fromDrop, fromInput } from "@/lib/folder/pick";
import type { FolderProblemCode, Picked } from "@/lib/folder/types";
import { CHOOSE, FROM_FILES, problemLine, type Mode } from "./words";

const BOX = "folder-files";

/** The first screen: one box for the folder, or for files where a folder can't be picked. */
export function Choose({
  back,
  free,
  room,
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
  room: number;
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
  const box = (touch ? CHOOSE.touchBox : CHOOSE.box)[mode];
  const other: Mode = mode === "folder" ? "files" : "folder";

  return (
    <section className="folder-choose">
      <div className="folder-intro">
        {back}
        <h1 ref={top} tabIndex={-1} className="folder-heading">
          {CHOOSE.heading[touch ? "files" : "folder"]}
        </h1>
        <p className="folder-lead">{CHOOSE.line[mode]}</p>
        {free}
        <p className="folder-room">{CHOOSE.left(room)}</p>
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
          label={box}
          isLabelHidden
          placeholder={box}
          isMultiple
          value={null}
          onChange={(picked) => {
            if (dropped.current || !picked) return;
            const files = fromInput(Array.isArray(picked) ? picked : [picked]);
            if (files.length) onPick(files);
          }}
          {...((mode === "folder" ? { webkitdirectory: "" } : {}) as object)}
        />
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
