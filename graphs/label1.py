W='/home/user/Exhbt/.claude/worktrees/both/'
p=W+'e2e/story-draw.spec.ts'; s=open(p,encoding='utf-8').read()
a='''test("the line and the words by it can be seen in every look, on screen, with more contrast, and on paper", () => {'''
assert s.count(a)==1
s=s.replace(a,'''test("the drawing is named in the title's words alone, whatever the title holds, and nothing is printed round it", async () => {
  const { g } = (await graphs).find((q) => q.d.startsWith("07"))!;
  // Two of these are given places to break, by markup of their own; the last holds the signs that markup is made of.
  for (const title of ["Hand washing rose after the course, and most of it was still there in June", "Rates on after-lunch rounds rose with the course", 'Nurses "forgot" more <before> lunch & less after it']) {
    const line = drawLine({ ...g.recipe, title }, g.data, LOOKS[0]!)!, label = /<figure class="gx-figure" aria-label="([^"]*)"><div/.exec(line.plot)?.[1];
    expect((label ?? "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\\s/g, " ")).toBe(title.replace(/"(\\w+)"/, "“$1”"));
    expect(line.plot.replace(/<svg[\\s\\S]*?<\\/svg>/g, "").replace(/"[^"]*"/g, "").replace(/<[^>]*>/g, "").trim(), title).toBe("");
  }
  expect(drawLine({ ...g.recipe, title: "Hand washing rose after the course, and most of it was still there in June" }, g.data, LOOKS[0]!)!.foot).toContain('<span class="gx-part');
});

'''+a)
open(p,'w',encoding='utf-8').write(s)
