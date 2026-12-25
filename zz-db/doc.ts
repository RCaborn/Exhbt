// One project from the tests' own fixture, as the database keeps it.
import { writeFileSync } from "node:fs";
import { fullFixture } from "../e2e/fixtures/portfolio-pages";

writeFileSync("/tmp/zz/doc.json", JSON.stringify(fullFixture("x", null, "max").exhbts[0]!.doc));
