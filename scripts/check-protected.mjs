// Fails when a change touches what visitors see (portfolio-first rule 10; docs/decisions/0031-portfolio-first.md).
//
// It lists the files this checkout has changed against origin/main (what is committed since the two branched,
// and what is changed or new in the working tree) and fails if any is:
//  - under app/(portfolio)/ (the visitors' pages), added, changed or deleted;
//  - lib/portfolio.ts or lib/plan-rules.ts;
//  - a file under e2e/golden/portfolio/ that already exists on origin/main and is changed or deleted
//    (the portfolio golden copies; ADDING one passes, because brief A writes them).
// It prints each file and why, then exits 1.
//
// Run it with `npm run check:protected`; CI runs it on pull requests. It fetches origin/main itself when the
// checkout is shallow or has no origin/main.
//
// A change a person has signed off may edit a protected file, and it edits this script to say so: it lists each file
// in ALLOWED below, with the reason and the commit whose copy of the file was signed off. The clean-up (brief L) is one
// such change. The founder signed off another on 16 Dec 2026: the foot links and the job-link label on visitors' pages
// (decision 0031, amended 17 Dec 2026). And a third on 17 Dec 2026: the goldens of the example portfolio, recorded
// again once its person became Alex McNeil (decision 0038), and four of them once more when the example's exhbt pages
// stopped naming Alex in words Alex had not approved.
import { execFileSync } from "node:child_process";

/**
 * What a signed-off change may edit: each file by its exact path, with the reason (`why`) and the commit whose copy of
 * the file is the one signed off (`at`). A listed file passes only while it is byte for byte that copy, so a later edit
 * to it fails the check again. Once the change is on main, the file matches origin/main and is not a change at all.
 * Brief L adds its named edits here.
 * @typedef {{ why: string, at: string }} Allowance
 */

/**
 * The Privacy and Report this page links at the foot of public portfolio, exhbt and job-link pages (audit P8, X3, H11,
 * L9) and the "written automatically by Exhbt" label on a job link's reasons (H16). The copies signed off are those
 * phase-2-audit-fixes recorded in a5cdcaaf, the commit before 81bc61ed held them back.
 * @type {Allowance}
 */
const FOOT_LINKS = {
  why: "the foot links and job-link label on visitors' pages; signed off by the founder, 16 Dec 2026 ('Merge all', 'just merge all automatically')",
  at: "a5cdcaaf1fd03ea9727407c86c5ed3e28451cdff",
};
/** The portfolio goldens recorded again for FOOT_LINKS. Each name is exactly two files: its .boxes.json and its .html. */
const FOOT_LINK_GOLDENS = [
  "demo", "exhbt-frame", "featured-hidden", "featured-image", "featured-set", "held-extras",
  "home-look-bloom", "home-look-classic", "home-look-exhbt", "home-look-ledger", "home-look-mono", "home-look-night",
  "home-look-notebook", "home-look-studio", "job-link", "legacy-layout", "long-name-exhbt", "long-name-notebook",
  "long-name-studio", "look-bloom", "look-bloom-blue", "look-bloom-lavender", "look-bloom-mint", "look-classic",
  "look-classic-black", "look-classic-burgundy", "look-classic-ochre", "look-exhbt", "look-ledger", "look-mono",
  "look-night", "look-notebook", "look-studio", "look-studio-black", "look-studio-green", "look-studio-mint",
  "look-studio-pink", "no-photo-exhbt", "no-photo-notebook", "no-photo-studio", "owner-preview", "sections-about-only",
  "sections-all-six-reversed", "sections-contact-only", "sections-default", "sparse-exhbt", "sparse-notebook",
  "sparse-studio", "what-is-an-exhbt",
];

/**
 * The goldens that draw the example portfolio, recorded again once its person became Alex McNeil, with made-up
 * projects and the approved note beside every set of ticks (decision 0038): the /demo page and Home's look pictures.
 * What is an exhbt no longer draws a portfolio (decision 0037), so its golden is not one of them and stays as main has it. The copies signed off are those recorded in 76f354ea. The four /demo/<slug>
 * exhbt goldens were first recorded there too, and are held to a later copy (EXAMPLE_SIDEBAR).
 * @type {Allowance}
 */
const EXAMPLE_PERSON = {
  why: "the example portfolio's goldens, recorded again for its new person (decision 0038); signed off by the founder, who asked on 16 Dec 2026 for the site's examples to be Alex McNeil's and said on 17 Dec 2026 'Alex approved it'",
  at: "76f354eabcf1bb001625960ea06449102e0f2855",
};
/** The portfolio goldens recorded again for EXAMPLE_PERSON. Each name is exactly two files: its .boxes.json and its .html. */
const EXAMPLE_PERSON_GOLDENS = [
  "demo", "home-look-bloom", "home-look-classic", "home-look-exhbt", "home-look-ledger", "home-look-mono",
  "home-look-night", "home-look-notebook", "home-look-studio",
];
/**
 * The exhbt goldens (e2e/layout-parity.spec.ts, decision 0027) of the four example exhbts, new under their new slugs.
 * This script does not guard e2e/golden/ outside portfolio/, so they would pass unlisted; listed, each is held to the
 * copy signed off, as the portfolio goldens are. The old slugs' goldens were deleted, and a deleted file is not listed.
 */
const EXAMPLE_PERSON_EXHBTS = ["small-planets", "power-demand", "volunteer-rota", "galaxy-distances"];
/**
 * The goldens of EXAMPLE_PERSON_EXHBTS, recorded again once the example's exhbt pages named Alex only in words Alex
 * approved: the sidebar's label and its button say "About this work" and "All the work" (decision 0038). Each .html
 * changed in those three places alone, and each .boxes.json is the copy it was at 76f354ea. The copies signed off are
 * those in 87a3d0fc.
 * @type {Allowance}
 */
const EXAMPLE_SIDEBAR = {
  why: "the example exhbts' goldens, recorded again when their sidebar stopped naming Alex in words Alex had not approved (decision 0038); signed off by the founder, who asked on 16 Dec 2026 for the site's examples to be Alex McNeil's and said on 17 Dec 2026 'Alex approved it'",
  at: "87a3d0fc64a14777bf2365da1aa5e248b9e27613",
};

/**
 * The new names (decision 0044): the whole page is "your exhbt", and each piece of work in it is a project. The words change
 * in the visitors' page and the plans' refusals and in the goldens that hold them. The copies signed off are those in 29c73d6f.
 * @type {Allowance}
 */
const NEW_NAMES = {
  why: "the new names (decision 0044); signed off by the founder on 23 Dec 2026, from a page that lists every changed line: 'Full approval'",
  at: "29c73d6f83437b705f9874e61179aa6868185a04",
};
/** The portfolio goldens recorded again for NEW_NAMES, each file by its name. */
const NEW_NAMES_GOLDENS = [
  "builder-look-cards.html", "demo.html", "exhbt-frame.boxes.json", "exhbt-frame.html", "featured-hidden.html",
  "featured-image.html", "featured-set.html", "held-extras.html", "home-look-bloom.html", "home-look-classic.html",
  "home-look-exhbt.html", "home-look-ledger.html", "home-look-mono.html", "home-look-night.html",
  "home-look-notebook.html", "home-look-studio.html", "legacy-layout.html", "long-name-exhbt.html",
  "long-name-notebook.html", "long-name-studio.html", "look-bloom-blue.html", "look-bloom-lavender.html",
  "look-bloom-mint.html", "look-bloom.html", "look-classic-black.html", "look-classic-burgundy.html",
  "look-classic-ochre.html", "look-classic.html", "look-exhbt.html", "look-ledger.html", "look-mono.html",
  "look-night.html", "look-notebook.html", "look-studio-black.html", "look-studio-green.html",
  "look-studio-mint.html", "look-studio-pink.html", "look-studio.html", "no-photo-exhbt.html",
  "no-photo-notebook.html", "no-photo-studio.html", "owner-preview.boxes.json", "owner-preview.html",
  "sections-about-only.html", "sections-all-six-reversed.html", "sections-contact-only.html", "sections-default.html",
  "sparse-exhbt.html", "sparse-notebook.html", "sparse-studio.html",
];

/**
 * The eight new themes (decision 0047), switched off: each file draws a page, a link's picture or a tab icon in a new
 * theme only for somebody who has chosen one, and the plans' rule turns down a theme they aren't offered. No golden
 * changes. The copies signed off are those in 460ebdb1.
 * @type {Allowance}
 */
const NEW_THEMES = {
  why: "the eight new themes, switched off (decision 0047); signed off by the founder on 23 Dec 2026, from a page that names each of the seven files and what it does: 'go for it!'",
  at: "460ebdb13f4b0911a3be0bda844c943ba6e6e871",
};
const NEW_THEMES_FILES = [
  "app/(portfolio)/p/[username]/page.tsx",
  "app/(portfolio)/p/[username]/preview.png/route.tsx",
  "app/(portfolio)/p/[username]/initials.svg/route.ts",
  "app/(portfolio)/p/[username]/[slug]/page.tsx",
  "app/(portfolio)/p/[username]/[slug]/preview.png/route.tsx",
  "lib/plan-rules.ts",
  "lib/portfolio.ts",
];

/**
 * The labels along the foot of a line graph, which ran into each other on a narrow page (components/charts/LineChart.tsx). Only
 * which labels show has changed, in the goldens of the earlier looks that draw one. The copies signed off are those in d8b9b977.
 * @type {Allowance}
 */
const WEEK_LABELS = {
  why: "the labels under a line graph no longer run into each other; signed off by the founder on 25 Dec 2026, from a status page that says 'Clearer week labels on students' graphs. This changes pages that are already live, so I need your yes': 'Go forth with all you are waiting on'",
  at: "d8b9b977dd3b27ce667a3a1ba9f2aa0f8719aef7",
};
/** The portfolio goldens recorded again for WEEK_LABELS. Each name is exactly two files: its .boxes.json and its .html. */
const WEEK_LABELS_GOLDENS = [
  "featured-hidden", "featured-image", "featured-set", "job-link", "legacy-layout", "long-name-exhbt",
  "long-name-studio", "look-bloom", "look-bloom-blue", "look-bloom-lavender", "look-bloom-mint", "look-classic",
  "look-classic-black", "look-classic-burgundy", "look-classic-ochre", "look-exhbt", "look-ledger", "look-night",
  "look-studio", "look-studio-black", "look-studio-green", "look-studio-mint", "look-studio-pink", "no-photo-exhbt",
  "no-photo-studio", "sections-about-only", "sections-all-six-reversed", "sections-default",
];

/**
 * A graph of more than 400 rows is drawn on a visitor's page as its owner made it, in place of its plain chart: the page asks for the file its
 * rows are kept in (decision 0046). Two lines of one page.
 * @type {Allowance}
 */
const LONG_GRAPHS = {
  why: "a visitor's page fetches the rows of a long graph (decision 0046); signed off by the founder on 25 Dec 2026: 'You have approval to put all things live to all when they are done!'",
  at: "a125e785e43b38eb3d8fc477be34a89fd0d3a4ef",
};

/** @type {Map<string, Allowance>} */
const ALLOWED = new Map([
  ["app/(portfolio)/p/[username]/page.tsx", FOOT_LINKS],
  ["app/(portfolio)/p/[username]/[slug]/page.tsx", FOOT_LINKS],
  ["app/(portfolio)/p/[username]/[slug]/layout.tsx", FOOT_LINKS],
  ...FOOT_LINK_GOLDENS.flatMap((name) =>
    [`e2e/golden/portfolio/${name}.boxes.json`, `e2e/golden/portfolio/${name}.html`].map(
      (path) => /** @type {[string, Allowance]} */ ([path, FOOT_LINKS]),
    ),
  ),
  // After FOOT_LINKS on purpose: all nine names are in FOOT_LINK_GOLDENS too, whose copies are on main now, and in a Map
  // a later entry for a path takes the place of an earlier one, so these are the copies signed off.
  ...EXAMPLE_PERSON_GOLDENS.flatMap((name) =>
    [`e2e/golden/portfolio/${name}.boxes.json`, `e2e/golden/portfolio/${name}.html`].map(
      (path) => /** @type {[string, Allowance]} */ ([path, EXAMPLE_PERSON]),
    ),
  ),
  ...EXAMPLE_PERSON_EXHBTS.flatMap((slug) =>
    [`e2e/golden/demo-${slug}.boxes.json`, `e2e/golden/demo-${slug}.html`].map(
      (path) => /** @type {[string, Allowance]} */ ([path, EXAMPLE_SIDEBAR]),
    ),
  ),
  // Last on purpose: most of these are listed above too, and a later entry takes the place of an earlier one.
  ["app/(portfolio)/p/[username]/page.tsx", NEW_NAMES],
  ["lib/plan-rules.ts", NEW_NAMES],
  ...NEW_NAMES_GOLDENS.map((name) => /** @type {[string, Allowance]} */ ([`e2e/golden/portfolio/${name}`, NEW_NAMES])),
  // After every other list, for the same reason.
  ...NEW_THEMES_FILES.map((path) => /** @type {[string, Allowance]} */ ([path, NEW_THEMES])),
  // Last of all: every one of these is listed above too.
  ...WEEK_LABELS_GOLDENS.flatMap((name) =>
    [`e2e/golden/portfolio/${name}.boxes.json`, `e2e/golden/portfolio/${name}.html`].map(
      (path) => /** @type {[string, Allowance]} */ ([path, WEEK_LABELS]),
    ),
  ),
  // The last word on this page: its earlier copies are on main.
  ["app/(portfolio)/p/[username]/[slug]/page.tsx", LONG_GRAPHS],
]);

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};

if (tryGit("rev-parse", "--is-shallow-repository") === "true" || tryGit("rev-parse", "--verify", "--quiet", "origin/main") === null) {
  console.log("Fetching origin/main (the checkout is shallow or has no origin/main)...");
  const shallow = tryGit("rev-parse", "--is-shallow-repository") === "true";
  git("fetch", "--no-tags", ...(shallow ? ["--unshallow"] : []), "origin", "+main:refs/remotes/origin/main");
}

const base = git("merge-base", "origin/main", "HEAD");
// Status and path for each change since the branch point: committed, staged or not. No rename detection, so a move is a delete and an add.
const changes = new Map();
for (const line of git("diff", "--name-status", "--no-renames", "-z", base).split("\0").reduce((out, part, i, all) => {
  if (i % 2 === 0 && part) out.push(`${part}\t${all[i + 1]}`);
  return out;
}, [])) {
  const [status, path] = line.split("\t");
  changes.set(path, status);
}
// New files not yet added to git.
for (const path of git("ls-files", "--others", "--exclude-standard", "-z").split("\0")) if (path) changes.set(path, "A");

const onMain = (path) => tryGit("cat-file", "-e", `origin/main:${path}`) !== null;
/** Whether the file in the working tree is byte for byte its copy at `commit` (the same blob id). */
const sameAs = (path, commit) => {
  const signedOff = tryGit("rev-parse", "--verify", "--quiet", `${commit}:${path}`);
  return signedOff !== null && signedOff === tryGit("hash-object", "--", path);
};

const problems = [];
let signedOff = 0;
for (const [path, status] of [...changes].sort()) {
  const allowed = ALLOWED.get(path);
  if (allowed && sameAs(path, allowed.at)) {
    signedOff++;
    continue;
  }
  if (allowed) {
    problems.push([path, `allowed only as it was at ${allowed.at.slice(0, 8)} (${allowed.why}); it differs from that copy`]);
    continue;
  }
  if (path.startsWith("app/(portfolio)/")) problems.push([path, "visitors' pages (app/(portfolio)/) are not edited"]);
  else if (path === "lib/portfolio.ts" || path === "lib/plan-rules.ts") problems.push([path, "what visitors' pages are built from; not edited"]);
  else if (path.startsWith("e2e/golden/portfolio/") && status !== "A" && onMain(path)) {
    problems.push([path, `a portfolio golden copy already on origin/main is ${status === "D" ? "deleted" : "changed"}; only adding new ones is allowed`]);
  }
}

if (problems.length) {
  console.error("Protected files changed (visitors' pages must not change):");
  for (const [path, why] of problems) console.error(`  ${path}: ${why}`);
  process.exit(1);
}
console.log(`protected check ok (${changes.size} changed files, ${signedOff ? `${signedOff} protected ones as signed off in ALLOWED` : "none protected"})`);
