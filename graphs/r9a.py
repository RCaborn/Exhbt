import re
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def sub(f,a,b,n=1):
    s=open(R+f).read(); assert s.count(a)==n,(f,s.count(a),a[:90]); open(R+f,'w').write(s.replace(a,b))

# 1. the kind "picture"
sub('plan.ts','  kind: z.enum(KINDS),','  /** "picture": one of those code offered (offers.ts), by its code in `file.form`. */\n  kind: z.enum([PICTURE, ...KINDS]),')
sub('plan.ts','export type Kind = (typeof KINDS)[number];','export type Kind = (typeof KINDS)[number];\n/** What an answer says instead of a kind when it takes a picture code offered. Nothing past mend.ts sees it. */\nexport const PICTURE = "picture";')
new_kind='''- kind: the picture that shows it best. Its numbers must be the very ones the finding compares. How many were collected is no finding.
  "picture": one of those listed in <pictures>, when the message has that list. Code draws each of them from every row of the file, so take it before any kind below whenever one shows the finding. Put its code, such as "O2", in file as form, and leave across, rows, limit and the rest of file empty.
'''
old_kind='''- kind: the picture that shows it best. Its numbers must be the very ones the finding compares. How many were collected is no finding.
'''
old_file=''' Where <pictures> lists one that shows the finding, take that instead, however few the rows: form is its code, such as "O2", and table, x, y and by are empty. Then leave across and rows empty. Otherwise leave file empty.'''
new_file=''' Then leave across and rows empty. Otherwise, unless kind is "picture", leave file empty.'''
for f in ('plan.ts','rules.txt'):
    s=open(R+f).read(); assert s.count(old_kind)==1 and s.count(old_file)==1,(f,s.count(old_kind),s.count(old_file))
    s=s.replace(old_kind,new_kind).replace(old_file,new_file); open(R+f,'w').write(s)

sub('mend.ts','import { KINDS, type Kind } from "./plan";','import { KINDS, PICTURE, type Kind } from "./plan";')
sub('mend.ts','kind0 = kindIn(o.kind), given = o.rows;','taken = new RegExp(`^(?:a |the |one )?${PICTURE}s?\\\\b`, "i").test(said(o.kind)), kind0 = taken ? null : kindIn(o.kind), given = o.rows;')
sub('mend.ts','const f = isMap(o.file) ? o.file : {}, file = some(f.form) && (some(f.table) || isOffer(some(f.form))) ? { table: some(f.table), form: some(f.form),','const f0 = isMap(o.file) ? o.file : { form: o.file }, /* Its code beside the wrong name: { table: "O2" }. */ f = !some(f0.form) && isOffer(some(f0.table)) ? { ...f0, form: f0.table, table: "" } : f0, file = some(f.form) && (some(f.table) || isOffer(some(f.form))) ? { table: some(f.table), form: some(f.form),')
sub('mend.ts','let kind = kind0 ?? (file && !rows.length ? "dots" : "none");','let kind = kind0 ?? (file && !rows.length || taken && !rows.length ? "dots" : "none"); if (taken && !file) note("a picture was taken and not named");')
