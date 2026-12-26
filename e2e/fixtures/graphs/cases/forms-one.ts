/** Run by e2e/graphs-forms-one.spec.ts in a program of its own, where nothing has been loaded yet. It prints what it found. */
import { formOf } from "@/lib/graphs/forms";
import { fetchForm } from "@/lib/graphs/forms/one";
import { MORE_FORMS } from "@/lib/graphs/recipe";

const told: [name: string, ok: boolean, more: string][] = [],
  is = (name: string, ok: boolean, more = "") => void told.push([name, ok, more]);
async function run() {
  const throws = (id: string) => {
    try {
      formOf(id);
      return false;
    } catch (e) {
      return /isn't loaded/.test(String(e));
    }
  };
  is("nothing is held at first", throws("stay") && throws("net"));
  is("a form that draw/ itself draws is no module", formOf("marks") === undefined && formOf(undefined) === undefined);
  is("a name nobody knows is no form", formOf("banana") === undefined && fetchForm("banana") === undefined && fetchForm("constructor") === undefined);
  const p = fetchForm("stay"),
    again = fetchForm("stay");
  is("two who ask at once wait for one fetch", !!p && p === again);
  await p;
  is("after it the form is there", formOf("stay")?.id === "stay");
  is("and nobody waits for it again", fetchForm("stay") === undefined);
  is("the others are still not there", throws("net"));
  const made = MORE_FORMS.filter((id) => throws(id) || formOf(id));
  for (const id of made) {
    await fetchForm(id);
    is(`${id} can be fetched by itself`, formOf(id)?.id === id);
  }
  const { LIST } = await import("@/lib/graphs/forms/all");
  is(
    "a page can fetch every form a server has, and no more",
    made.length === LIST.length && LIST.every((f) => made.includes(f.id as never)),
    `${made.length} and ${LIST.length}`,
  );
}
void run().then(() => console.log(JSON.stringify(told)));
