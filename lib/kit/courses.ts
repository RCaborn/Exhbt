import type { Piece } from "./pieces";

/** What people call their course, for a picture whose own name they wouldn't type. A new course works without a line here. */
const ALSO: Record<string, string> = {
  geography: "geology geological earth science oceanography meteorology environmental rivers physical human gis",
  engineering: "civil mechanical structural aerospace electrical materials beng meng electronics automotive aviation naval",
  maths: "mathematics statistics stats actuarial",
  archaeology: "anthropology ancient classics heritage",
  biology: "biological forensic biomedical bioscience zoology genetics biochemistry life sciences microbiology",
  psychology: "neuroscience counselling criminology sociology behavioural",
  nursing: "midwifery veterinary vet radiography optometry osteopathy medicine medical health paramedic physiotherapy healthcare dentistry pharmacy social work nurse nurses occupational therapy radiotherapy dental hygiene operating department practice odp doctor medics vets care",
  "computer-science": "cs compsci computing web robotics software data science ai artificial intelligence cyber security information technology games it coding coder programming developer",
  economics: "accounting finance econometrics ppe banking",
  history: "medieval classics war studies heritage",
  chemistry: "chemical biochemistry pharmacology pharmacy",
  physics: "astronomy astrophysics space",
  business: "management marketing hr human resources tourism events entrepreneurship logistics retail supply chain travel",
  fashion: "textiles design art fine art illustration graphic costume jewellery artist painting sculpture ceramics hair beauty",
  law: "llb legal criminology policing lawyer solicitor barrister",
  sport: "sports exercise physiology coaching physiotherapy kinesiology fitness personal training football",
  architecture: "real estate landscape interior design planning construction surveying product design building",
  food: "nutrition dietetics culinary hospitality dietitian chef cooking catering",
  education: "teaching childcare youth primary early years childhood pgce teacher teachers",
  politics: "ir political social policy public administration international relations policy government sociology ppe philosophy development",
  film: "media journalism photography television drama theatre acting dance performing arts music animation production filmmaker filmmaking actor",
  ecology: "conservation wildlife zoology environmental marine animal agriculture forestry farming horticulture",
  english: "liberal arts american studies religious religion literature creative writing language humanities philosophy theology writer publishing library",
  linguistics: "languages french spanish german modern translation speech therapy",
};

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** Words that stand in half the courses there are, or in none. They count only where nothing else was typed. */
const EMPTY = new Set(["and", "with", "of", "the", "in", "studies", "science", "sciences", "ba", "bsc", "ma", "msc", "hons", "degree"]);

/** One word in two forms: a historian does history, and an economist economics. */
function sameStem(a: string, b: string): boolean {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n > 5 && n >= 0.6 * Math.min(a.length, b.length);
}

/** The courses somebody may mean, their own name first. Nothing typed is all of them. */
export function coursesFor<T extends Pick<Piece, "id" | "name">>(typed: string, courses: T[]): T[] {
  const all = plain(typed).split(" ").filter(Boolean), told = all.filter((w) => !EMPTY.has(w)), words = told.length ? told : all;
  if (!words.length) return courses;
  const scored = courses.map((c) => {
    const own = plain(c.name).split(" "), also = (ALSO[c.id] ?? "").split(" ");
    const hit = (among: string[], w: string) => among.some((x) => x.startsWith(w) || (w.length > 4 && x.length > 4 && w.startsWith(x)) || sameStem(x, w));
    const each = words.map((w) => (hit(own, w) ? 3 : hit(also, w) ? 1 : 0));
    return { c, answers: each.filter(Boolean).length, n: each.reduce<number>((sum, n) => sum + n, 0) };
  });
  // A course that answers more of the words leaves out those that answer fewer: "vet med" isn't media.
  const answers = Math.max(1, ...scored.map((s) => s.answers)), found = scored.filter((s) => s.answers === answers);
  const most = Math.max(0, ...found.map(({ n }) => n));
  return found.filter(({ n }) => words.length === 1 || n >= Math.min(most, 3)).sort((a, b) => b.n - a.n).map(({ c }) => c);
}
