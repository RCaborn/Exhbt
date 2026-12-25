D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def clashes(s):
    out=[];i=0
    while True:
        a=s.find('<<<<<<< HEAD\n',i)
        if a<0: return out
        m=s.index('=======\n',a); b=s.index('>>>>>>> ',m); e=s.index('\n',b)+1
        out.append((a,s[a+13:m],s[m+8:b],e)); i=e
def settle(p,fs):
    s=open(D+p,encoding='utf8').read(); c=clashes(s); assert len(c)==len(fs),(p,len(c))
    out='';i=0
    for (a,o,t,e),f in zip(c,fs): out+=s[i:a]+f(o,t); i=e
    out+=s[i:]; assert '<<<<<<<' not in out and '>>>>>>>' not in out; open(D+p,'w',encoding='utf8').write(out)
def one(s,old,new):
    assert s.count(old)==1,(s.count(old),old[:90]); return s.replace(old,new)
settle('forms/index.ts',[lambda o,t: one(o,'net, tree]','net, tree, cases, piles, panels]')])
settle('forms/kit.ts',[
  lambda o,t: one(o,'return unitKey(said) === unitKey(own); };','return unitKey(said) === unitKey(own) || unitFactor(said, own) === 1 /* "61.6 minutes" of a column in min */; };'),
  lambda o,t: o])
settle('table.ts',[
  lambda o,t: one(o,'export type Left = { row: number; why: string; name: string };','export type Left = { row: number; why: string; name: string; /** The column whose value the write-up knows it by. */ col?: string };'),
  lambda o,t: one(one(one(t,'raw.head[c] ?? name, near','head[c] ?? name, near').replace('col = typed(name, raw.head[c] ?? name','col = typed(name, head[c] ?? name'),'raw.codes[c] !== raw.head[c]','raw.codes[c] !== head[c]'),'cols.push(col);','cols.push(col); at.push(c);')])
print('settled')
