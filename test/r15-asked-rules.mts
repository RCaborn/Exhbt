import { existsSync, readFileSync } from "node:fs";
import { ASKED_RULES, AskedSchema } from "../asked";
import { askedPaper } from "../asked-paper";
import { ASKED_KINDS } from "../asked-plan";
import { withFile, wrote } from "./r15-asked-kit";
import { end, is } from "./ok";

/** The rules Haiku plans by are the ones that were tried, word for word, and what is sent with them holds the write-up, the tables and the special pictures by their codes. */
const kept = readFileSync(new URL("./r15-asked-rules.txt", import.meta.url), "utf8"),
  tried = new URL("../../asked/rules4.txt", import.meta.url);
is("the rules are the ones that were tried", ASKED_RULES.trim() === kept.trim());
if (existsSync(tried)) is("and the copy here is the one beside the answers", kept === readFileSync(tried, "utf8"));
for (const k of ASKED_KINDS) is(`the rules speak of "${k}"`, ASKED_RULES.includes(`"${k}"`));
for (const f of Object.keys(AskedSchema.shape))
  is(`the rules have a line for ${f}`, new RegExp(`^- (?:rows and )?${f}(?: and across)?:`, "m").test(ASKED_RULES));

const long = Array.from({ length: 90 }, (_, i) => [`P${i + 1}`, i % 2 ? "walk" : "bus", 10 + ((i * 7) % 23)]),
  m = await withFile(
    "trips.csv",
    [["person", "way", "minutes"], ...long],
    "# Getting to college\n\nI asked 90 people how long they take.\n\n| Way | Minutes |\n|---|---|\n| Walk | 21 |\n| Bus | 20 |\n\nWalking and the bus take about as long.",
  ),
  sent = askedPaper(m);
is("the write-up is sent", sent.includes("Walking and the bus take about as long"));
is("the small table is sent as it was typed", /Walk\s*\|\s*21/.test(sent), sent.slice(0, 900));
is("the long file is a card with its columns", /trips\.csv/.test(sent) && /person/.test(sent) && /minutes/.test(sent));
is("the long file's rows are not all sent", !sent.includes("P57"));
is("the special pictures come last, by their codes", /<pictures>\nO1 [\s\S]*<\/pictures>$/.test(sent), sent.slice(-300));
is(
  "a project no special picture fits is sent none",
  !/<pictures>/.test(askedPaper(await wrote("# Two mugs\n\nThe lidded mug stayed warm for 40 minutes."))),
);
is("no numbers worked out by code are offered", !/worked out by code/.test(sent));
end();
