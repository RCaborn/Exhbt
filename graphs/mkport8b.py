# One-off: port8.mjs learns plain imports, and looks for every import's file.
p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/port8.mjs'
s=open(p,encoding='utf-8').read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:100],s.count(a)); s=s.replace(a,b)
sub('files.set(f, text.replace(/(from |(?<![\\w.])import\\()"(\\.[^"]*)"/g,','files.set(f, text.replace(/(from |(?<![\\w.])import\\(|(?<![\\w.])import )"(\\.[^"]*)"/g,')
sub('quiet(f, read(f)).replace(/(from |(?<![\\w.])import\\()"(\\.[^"]*)"/g,','quiet(f, read(f)).replace(/(from |(?<![\\w.])import\\(|(?<![\\w.])import )"(\\.[^"]*)"/g,')
sub('      const from = nameIn(`test/${f}`, q.moduleSpecifier.text);\n','      const from = nameIn(`test/${f}`, q.moduleSpecifier.text);\n      if (!q.importClause) { bare.add(from); continue; }\n')
sub('s = parse(f, text), head = new Map(), body = [];','s = parse(f, text), head = new Map(), body = [], bare = new Set();')
sub('.filter(Boolean).join(", ")} from "${from}";` : ""; }).filter(Boolean);','.filter(Boolean).join(", ")} from "${from}";` : ""; }).filter(Boolean);\n  // A line that only loads a file is there for what the file does.\n  for (const from of bare) if (!lines.some((l) => l.endsWith(`"${from}";`))) lines.push(`import "${from}";`);')
sub('if (/import\\.meta/.test(text)) wrong.push(`${f} looks for a file beside itself','if (/import\\.meta|__dirname/.test(text)) wrong.push(`${f} looks for a file beside itself')
sub('if (/import\\.meta/.test(code)) wrong.push(`test/${f} looks for a file beside itself','if (/import\\.meta|__dirname/.test(code)) wrong.push(`test/${f} looks for a file beside itself')
sub('export const DRAW = join(process.cwd(), "components/graphs/draw");\n','export const DRAW = join(process.cwd(), "components/graphs/draw");\nexport const FORMS = join(process.cwd(), "lib/graphs/forms");\n')
sub('/* 6. Compare and write,','''/* Every import leads to a file that is copied or that the app has. The type check says nothing about a line that only loads a file. */
for (const [f, text] of out) for (const m of text.matchAll(/(?:from |(?<![\\w.])import\\(|(?<![\\w.])import )"((?:\\.|@\\/)[^"]*)"/g)) {
  const at = m[1].startsWith("@/") ? m[1].slice(2) : join(dirname(f), m[1]);
  if (!["", ".ts", ".tsx", ".mjs", "/index.ts", "/index.tsx"].some((e) => out.has(at + e) || (e && existsSync(join(to, at + e))) || (/\\.(?:json|css|mjs|js)$/.test(at) && existsSync(join(to, at))))) wrong.push(`${f} loads "${m[1]}", and there is no such file`);
}

/* 6. Compare and write,''')
open(p,'w',encoding='utf-8').write(s)
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/'
s=open(E+'test/where.ts',encoding='utf-8').read(); a='export const DRAW = join(HERE, "../draw");\n'; assert s.count(a)==1
s=s.replace(a,a+'export const FORMS = join(HERE, "../forms");\n'); open(E+'test/where.ts','w',encoding='utf-8').write(s)
s=open(E+'test/r14-h-sources.ts',encoding='utf-8').read(); print(s[:400]); 
a='const root = join(__dirname, "..", "forms"),'; assert s.count(a)==1; s=s.replace(a,'const root = FORMS,')
i=s.index('const root = FORMS,'); s=s[:i]+s[i:]; s=s.replace('import { join } from "node:path";','import { join } from "node:path";\nimport { FORMS } from "./where";'); open(E+'test/r14-h-sources.ts','w',encoding='utf-8').write(s)
