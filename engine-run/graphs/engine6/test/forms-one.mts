// A page fetches the code of one form and no other, and asking for a form whose code isn't there is refused out loud.
import { is, end } from "./ok";
import { formOf } from "../forms";
import { fetchForm } from "../forms/one";
import { MORE_FORMS } from "../recipe";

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
const { LIST } = await import("../forms/all");
is(
  "a page can fetch every form a server has, and no more",
  made.length === LIST.length && LIST.every((f) => made.includes(f.id as never)),
  `${made.length} and ${LIST.length}`,
);
end();
