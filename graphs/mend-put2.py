W='/home/user/Exhbt/.claude/worktrees/graphs/'
def sub(path, pairs):
    s=open(W+path,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(path,s.count(a),a[:90])
        s=s.replace(a,b)
    open(W+path,'w',encoding='utf-8').write(s)
sub('components/exhbt-editor/figures/graph/typed.ts',[
("""  const now = useRef({ waiting: null as { v: T } | null, first: true, timer: 0 });
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });
""","""  // `sent` is what the project took since this was last drawn. Until it is drawn again, `stored` is what was there before.
  const now = useRef({ waiting: null as { v: T } | null, sent: null as { v: T } | null, first: true, timer: 0 });
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
    now.current.sent = null;
  });
"""),
("""    if (!no) n.first = false;
    return no;
""","""    if (!no) {
      n.first = false;
      n.sent = { v };
    }
    return no;
"""),
("""    n.waiting = same(v, stored) ? null : { v };
""","""    n.waiting = same(v, n.sent ? n.sent.v : stored) ? null : { v };
"""),
])
