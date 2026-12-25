import type { PlotData } from "@/lib/graphs/recipe";
import { fetchForm } from "@/lib/graphs/forms/one";
import type { Checked } from "./draw";
import { feel } from "./draw/feel";

const SET_OUT = ["data-brief", "data-bare", "data-noteless"] as const;

/** Makes a graph answer a hand (draw/feel.ts), once the code of its form is here. It rejects when that can't be fetched, and the drawing the server sent then stays as it is. */
export async function touch(graph: Checked): Promise<(root: HTMLElement, rows?: PlotData) => () => void> {
  await fetchForm(graph.recipe.form);
  return (root, rows) => {
    // How the server set the figure out (its line of words over the drawing, no note, no sums) is written on the figure, and `feel` reads it from what it is given.
    // Without it the script's drawing comes out taller than the server's, and in view it would have to give way to it.
    const figure = root.querySelector(".gx-figure");
    for (const how of SET_OUT) if (figure?.hasAttribute(how)) root.setAttribute(how, figure.getAttribute(how)!);
    return feel(root, rows ? { ...graph, data: rows } : graph);
  };
}
