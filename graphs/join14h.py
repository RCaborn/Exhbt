import re
def fix(f, new):
    s=open(f,encoding='utf-8').read()
    n=len(re.findall(r'^<<<<<<< ',s,flags=re.M)); assert n==1,(f,n)
    s=re.sub(r'^<<<<<<< HEAD\n.*?^>>>>>>> [0-9a-f]+\n',lambda m:new,s,flags=re.S|re.M)
    open(f,'w',encoding='utf-8').write(s)
fix('forms/curve/tracks.ts','''    const on = bright.has(t.part),
      [a, b] = held(t),
''')
fix('forms/tracks-upright.ts','''    gap = stairs ? 10 : s.phone ? 12 : 22,
    // Where two strips are the finding, the one that isn't last has room beside its bars for how much it was.
    after: number[] = L.map((q, i) => (words && share && dark.size > 1 && dark.has(q.key) && i < L.length - 1 ? (s.phone ? 14 : 28) : 0)),
    room = s.w - EDGE - left - gap * (L.length - 1) - after.reduce((a, b) => a + b, 0),
''')
fix('graph5.ts','''  answer = runView(inWordsOf(answer, paper), paper, material);
  second = runView(inWordsOf(second, paper), paper, material);
  const first1 =
      safe([], "the opposite", () => unlike(material, paper, answer, second, looked), null) ?? graphed(material, paper, answer, second, looked),
    d = safe(
      first1.misses,
      "the file\\u2019s own picture",
      () => swapped(2, "the file\\u2019s picture stands first", first1, fuller(material, paper, answer, second, first1)),
      first1,
    );
''')
