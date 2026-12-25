import re
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
s=open(E+'read.ts',encoding='utf8').read()
new='''  const { getDocumentProxy, getResolvedPDFJS } = await import("unpdf");
  const pdf = await getDocumentProxy(f.bytes.slice()),
    { OPS } = await getResolvedPDFJS(),
    { readPages } = await import("./pdf-tables"),
    got = await readPages(pdf, OPS, f.name);
  out.text = got.text;
  out.rest = got.rest;
  for (const t of got.tables) {
    out.tables.push(t.raw);
    out.grids!.push(t.grid);
  }
  if (out.text.replace(/\\s/g, "").length < 40)
    out.problems.push(`${f.name} looks like a scan: it holds pictures of pages, so there are no numbers to read.`);
  await drawnIn(pdf, f.name, out);
'''
s,n=re.subn(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>> 0ab4bd4[0-9a-f]*\n',lambda m:new,s,count=1,flags=re.S)
assert n==1
s=s.replace('/** Text with unpdf, and the points of each vector graph with the reader in pdf-drawn.ts. */','/** Text and tables with unpdf, by where the words stand (pdf-tables.ts), and the points of each vector graph with the reader in pdf-drawn.ts. */')
open(E+'read.ts','w',encoding='utf8').write(s); print('ok')
