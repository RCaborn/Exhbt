"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Check, Download, Eye, MoreHorizontal, Pencil, Plus, Save, Trash2, ZoomIn } from "lucide-react";
import { Button as AstryxButton } from "@astryxdesign/core/Button";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Button } from "@/components/ui/Button";
import { CopyLink } from "@/components/ui/CopyLink";

const I = { "aria-hidden": true, size: 16, strokeWidth: 2.25 } as const;

/** Two menus as an editor's bar has them: one plain, one with a red choice in it. */
function Menus() {
  return (
    <>
      <DropdownMenu
        button={{ label: "Look", variant: "ghost" }}
        items={[{ label: "Classic professional" }, { label: "Notebook" }, { label: "Night" }]}
      />
      <DropdownMenu
        button={{ label: "More", variant: "ghost", icon: <MoreHorizontal {...I} />, isIconOnly: true }}
        items={[{ label: "See as a visitor" }, { label: "Delete", variant: "destructive" }]}
      />
    </>
  );
}

export function Bar({ strength }: { strength: "glass-bar" | "glass-clear" }) {
  return (
    <div data-sample={strength} className={`${strength} glass-behind glass-pill inline-flex items-center gap-1 rounded-full p-2`}>
      <AstryxButton label="Rehang" variant="primary" className="glass-mint" />
      <Menus />
      <AstryxButton label="Add a project" variant="ghost" icon={<Plus {...I} />} className="max-sm:hidden" />
    </div>
  );
}

function Piece({ name, className, children }: { name: string; className: string; children: ReactNode }) {
  return (
    <div data-sample={name} className={className}>
      {children}
    </div>
  );
}

export function Strengths() {
  return (
    <div className="flex flex-wrap items-center gap-5">
      <Piece name="glass-clear" className="glass-clear inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold">
        <ZoomIn {...I} /> Clear
      </Piece>
      <Piece name="glass-bar" className="glass-bar inline-flex items-center gap-3 rounded-full px-5 py-3 text-sm">
        <span className="font-semibold">Bar</span>
        <span className="text-graphite">quiet words</span>
      </Piece>
      <Piece name="glass-panel" className="glass-panel rounded-[20px] px-5 py-4 text-sm">
        <span className="block font-semibold">Panel</span>
        <span className="block text-slate">small print, </span>
        <span className="text-jade">a link</span> and <span className="text-error">an error</span>
      </Piece>
      <Piece name="glass-ink" className="glass-ink inline-flex items-center gap-3 rounded-[14px] px-5 py-3 text-sm">
        <span className="font-semibold">Ink</span>
        <span className="text-slate">Saved just now</span>
      </Piece>
      <AstryxButton label="Mint, alone" variant="primary" className="glass-mint" data-sample="glass-mint" />
    </div>
  );
}

export function LookTools() {
  return (
    <div className="flex flex-wrap items-center gap-5">
      <Piece name="look-clear" className="glass-clear glass-look inline-flex size-9 items-center justify-center rounded-lg">
        <ZoomIn {...I} />
      </Piece>
      <Piece name="look-bar" className="glass-bar glass-look inline-flex items-center gap-1 rounded-full p-1.5">
        <IconButton label="Move up" size="sm" variant="ghost" icon={<ArrowUp {...I} />} />
        <IconButton label="Move down" size="sm" variant="ghost" icon={<ArrowDown {...I} />} />
        <IconButton label="Edit" size="sm" variant="ghost" icon={<Pencil {...I} />} />
        <span className="pr-3 text-sm text-graphite">Graph</span>
      </Piece>
      <Piece name="look-panel" className="glass-panel glass-look rounded-[20px] px-5 py-4 text-sm">
        <span className="block font-semibold">Alt text</span>
        <span className="text-graphite">What the picture shows</span>
      </Piece>
    </div>
  );
}

/** A button that has something to say when it has worked, as Save and Publish do. */
function Saves() {
  const [done, setDone] = useState(false);
  const words = done ? "Saved" : "Save";
  return (
    <Button variant="primary" label={words} onClick={() => setDone(!done)}>
      {done ? <Check {...I} className="tick-drawn" /> : <Save {...I} />}
      {/* As wide as its longer word, so nothing beside it moves. */}
      <span className="grid text-left *:[grid-area:1/1]">
        <span>{words}</span>
        <span aria-hidden className="invisible">
          Saved
        </span>
      </span>
    </Button>
  );
}

export function Answers() {
  return (
    <div className="flex flex-col gap-6">
      <div data-row="kinds" className="flex flex-wrap items-center gap-4">
        <Button variant="primary" size="lg" label="Get my free roadmap">
          Get my free roadmap <ArrowRight {...I} />
        </Button>
        <Button size="lg" label="See the example">
          See the example <ArrowUpRight {...I} />
        </Button>
        <span className="rounded-[20px] bg-mint p-3">
          <Button variant="ink" size="lg" label="Start now">
            Start now <ArrowRight {...I} />
          </Button>
        </span>
        <Button variant="danger" size="lg" label="Delete">
          <Trash2 {...I} /> Delete
        </Button>
        <Button variant="primary" size="lg" disabled>
          Not yet
        </Button>
        <Button variant="primary" size="lg" loading>
          Working
        </Button>
      </div>
      <div data-row="icons" className="flex flex-wrap items-center gap-4">
        <Button label="Back">
          <ArrowLeft {...I} /> Back
        </Button>
        <Button label="Add a project">
          <Plus {...I} /> Add a project
        </Button>
        <Button label="Download the PDF">
          <Download {...I} /> Download the PDF
        </Button>
        <Button label="See as a visitor">
          <Eye {...I} /> See as a visitor
        </Button>
        <Saves />
        <CopyLink href="/dev/glass" />
      </div>
    </div>
  );
}
