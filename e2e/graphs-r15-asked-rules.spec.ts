import { test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { ASKED_RULES, AskedSchema } from "../lib/graphs/asked";
import { askedPaper } from "../lib/graphs/asked-paper";
import { ASKED_KINDS } from "../lib/graphs/asked-plan";
import { withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";
import { RULES, TRIED } from "./fixtures/graphs/cases/where";

test("r15-asked-rules", async () => {
  /** The rules Haiku plans by are the ones that were tried, word for word, and what is sent with them holds the write-up, the tables and the special pictures by their codes. */
  const kept = readFileSync(RULES, "utf8");
  is("the rules are the ones that were tried", ASKED_RULES.trim() === kept.trim());
  if (existsSync(TRIED)) is("and the copy here is the one beside the answers", kept === readFileSync(TRIED, "utf8"));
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
  const knees = await withFile(
      "knees.csv",
      [
        ["person", "goniometer_deg", "phone_app_deg"],
        ...Array.from({ length: 45 }, (_, i) => [`P${i + 1}`, 90 + ((i * 7) % 50), 92 + ((i * 7) % 50) + ((i * 3) % 7) - 3]),
      ],
      "# Can a phone measure a knee?\n\nI measured 45 knees with a goniometer and with a phone app and looked at the agreement between them with a Bland-Altman plot. The app read 2 degrees higher on average.",
    ),
    special = askedPaper(knees);
  is("the special pictures come last, by their codes", /<pictures>\nO1 [\s\S]*<\/pictures>$/.test(special), special.slice(-300));
  is("where none fits, there is no list of them", !sent.includes("<pictures>"));
  is(
    "a project no special picture fits is sent none",
    !/<pictures>/.test(askedPaper(await wrote("# Two mugs\n\nThe lidded mug stayed warm for 40 minutes."))),
  );
  is("no numbers worked out by code are offered", !/worked out by code/.test(sent));
});
