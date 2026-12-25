import type { PlotData } from "@/lib/graphs/recipe";
import { fetchForm } from "@/lib/graphs/forms/one";
import type { Checked } from "./draw";
import { feel } from "./draw/feel";

/** Makes a graph answer a hand (draw/feel.ts), once the code of its form is here. It rejects when that can't be fetched, and the drawing the server sent then stays as it is. */
export async function touch(graph: Checked): Promise<(root: HTMLElement, rows?: PlotData) => () => void> {
  await fetchForm(graph.recipe.form);
  return (root, rows) => feel(root, rows ? { ...graph, data: rows } : graph);
}
