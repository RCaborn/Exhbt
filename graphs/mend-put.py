W='/home/user/Exhbt/.claude/worktrees/graphs/'
def sub(path, pairs):
    s=open(W+path,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(path,s.count(a),a[:90])
        s=s.replace(a,b)
    open(W+path,'w',encoding='utf-8').write(s)
sub('components/exhbt-editor/figures/graph/TiedField.tsx',[
("""              onClick={() => {
                const el = box.current, t = putIn(""","""              onClick={() => {
                // A step of its own for Undo, whether or not the press took the focus from the field: Safari gives a pressed button none.
                leave();
                const el = box.current, t = putIn("""),
])
sub('e2e/editor-inplace.spec.ts',[
("""    // The flowchart's toolbar lies over its section (its row on its edge, or the compact pair), so its words are checked whenever they change.
    expect(["edge", "compact"]).toContain(await tools.getAttribute("data-place"));
""","""    // The flowchart's toolbar lies over its section (its row on its edge, or the compact pair), so its words are checked whenever they change.
    // On a server's first pages it is there once the page's typefaces are: until then the words round it are shorter, and its row fits above.
    await expect(tools).toHaveAttribute("data-place", /^(edge|compact)$/);
"""),
])
