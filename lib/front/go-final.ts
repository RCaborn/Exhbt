import type { ExampleKey } from "./example-graphs";

/**
 * /go/final: the files in the heap. The names are the joke, so they are ones a student really has. Each becomes one of the
 * example's four projects when it is put in the viewfinder (components/front/go/final/).
 *
 *   name   as the file is called
 *   draws  the small picture beside it
 *   makes  the project of the example it turns into
 *   wide   only in a heap with room for it (a laptop)
 *   at     where it lies before any script: [across from the middle, up from the floor, turned], in pixels and radians,
 *          first in the narrow heap and then in the wide one. They are where the page's own script (heap.ts) let them
 *          fall, copied here, so the first screen is a heap before the script comes and a still one without it.
 */
export type HeapFile = {
  name: string;
  draws: "doc" | "sheet" | "slides" | "picture" | "code" | "folder";
  makes: ExampleKey;
  wide?: true;
  at: readonly [narrow: Spot, wide: Spot];
};
type Spot = readonly [x: number, y: number, a: number];

/** The first is the one the title names. It lies on top, and it is the one that goes in by itself. */
export const HEAP: readonly HeapFile[] = [
  { name: "dissertation_final_FINAL_v3.docx", draws: "doc", makes: "small-planets", at: [[26, 226, -0.09], [-9, 240, -0.2]] },
  { name: "Untitled7.ipynb", draws: "code", makes: "power-demand", at: [[-23, 189, -0.11], [-255, 170, -0.72]] },
  { name: "group project MINE.pptx", draws: "slides", makes: "volunteer-rota", at: [[37, 164, -0.1], [-233, 148, -0.72]] },
  { name: "asdfgh.py", draws: "code", makes: "galaxy-distances", at: [[109, 124, 0.33], [-2, 209, -0.17]] },
  { name: "IMG_4471 (poster).jpg", draws: "picture", makes: "galaxy-distances", at: [[74, 104, 0.35], [-86, 171, -0.02]] },
  { name: "Untitled (7).xlsx", draws: "sheet", makes: "volunteer-rota", at: [[-40, 109, 0.29], [52, 190, -0.76]] },
  { name: "lab report (1) (1).pdf", draws: "doc", makes: "small-planets", at: [[-83, 43, -0.43], [159, 200, -0.21]] },
  { name: "data_clean_CLEAN2.csv", draws: "sheet", makes: "power-demand", wide: true, at: [[0, 0, 0], [216, 146, 0.22]] },
  { name: "Document1.docx", draws: "doc", makes: "small-planets", at: [[-6, 45, -0.52], [132, 132, 0.21]] },
  { name: "plot (3).png", draws: "picture", makes: "galaxy-distances", at: [[102, 47, -0.01], [4, 121, 0.42]] },
  { name: "use_this_one.xlsx", draws: "sheet", makes: "volunteer-rota", wide: true, at: [[0, 0, 0], [150, 97, 0.22]] },
  { name: "essay ACTUAL final.docx", draws: "doc", makes: "power-demand", wide: true, at: [[0, 0, 0], [152, 65, 0.22]] },
  { name: "New folder (2)", draws: "folder", makes: "volunteer-rota", at: [[56, 16, -0.01], [-121, 140, -0.01]] },
  { name: "Screenshot at 03.12.44.png", draws: "picture", makes: "power-demand", wide: true, at: [[0, 0, 0], [-140, 108, -0.01]] },
  { name: "references DO NOT DELETE.docx", draws: "doc", makes: "small-planets", wide: true, at: [[0, 0, 0], [-90, 78, -0.01]] },
  { name: "code_old_BROKEN.py", draws: "code", makes: "galaxy-distances", wide: true, at: [[0, 0, 0], [19, 47, 0.01]] },
  { name: "final (use this one).pdf", draws: "doc", makes: "galaxy-distances", wide: true, at: [[0, 0, 0], [171, 15, 0]] },
  { name: "aaa.docx", draws: "doc", makes: "power-demand", wide: true, at: [[0, 0, 0], [-191, 45, -0.05]] },
  { name: "Copy of Copy of model.ipynb", draws: "code", makes: "galaxy-distances", wide: true, at: [[0, 0, 0], [-76, 15, -0.01]] },
];

/** What the field under the heap suggests, and what a file with no name typed is called. */
export const YOURS = "final_FINAL_v3.docx";
