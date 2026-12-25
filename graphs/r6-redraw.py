p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/round5/redraw3.sh'; s=open(p,encoding='utf-8').read()
a='''[ -f $run ] || sed "s#\\.\\./engine5/#../$E/#g" run5.mts > $run; }'''
b='''M=r6$e-make; [ -f $M/page.ts ] || { mkdir -p $M; cp join/make/nozod.ts join/make/package.json $M/; ln -s /home/user/Exhbt/.claude/worktrees/rel-e/node_modules $M/node_modules; sed "s#\\.\\./\\.\\./\\.\\./engine5/#../../$E/#g" join/make/page.ts > $M/page.ts; }
  [ -f $run ] || sed "s#\\.\\./engine5/#../$E/#g; s#\\./join/make/page#./$M/page#" run5.mts > $run
  # The page is drawn by the engine's own draw/ folder: with engine5's, "0 differ" would say nothing about a change there.
  grep -q "$E/draw/figure" $M/page.ts && grep -q "\\./$M/page" $run || { echo "$run draws its pages with another engine: nothing was drawn"; exit 1; }; }'''
assert s.count(a)==1; open(p+'.new','w',encoding='utf-8').write(s.replace(a,b))
