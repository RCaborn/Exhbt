import { ALL_THEMES as A, contrastRatio as c } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/portfolio-themes";
for (const t of A) console.log(t.id, t.type.display, t.type.body, t.shape.radiusBox, t.palette.figure);
for (const [a,b] of [["#00755d","#2fc797"],["#00755d","#3dcc9f"],["#00755d","#45d5a7"],["#00755d","#42d3a4"],["#0e0f12","#179274"],["#179274","#ffffff"],["#0e0f12","#5d6066"],["#5d6066","#ffffff"],["#92959b","#ffffff"],["#6f7278","#17191d"],["#6f7278","#ffffff"],["#a4a8ae","#ffffff"]] ) console.log(a,b,c(a,b).toFixed(2));
