import re
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine8j/'
def cut(f,new):
    s=open(E+f,encoding='utf-8').read(); m=re.findall(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',s,flags=re.S); assert len(m)==1,(f,len(m))
    s=re.sub(r'<<<<<<< [^\n]*\n.*?=======\n.*?>>>>>>> [^\n]*\n',lambda _:new(*m[0]),s,flags=re.S); open(E+f,'w',encoding='utf-8').write(s)
cut('forms/names.ts',lambda a,b:a+'};\n'+b)
def g(a,b):
    a1,a2=a.split('export function gainsaid('); b1,b2=b.split('export function gainsaid('); assert '[theirs, moved, steady, apart, few, through, mistaken, carried]' in b2 and '[moved, steady, apart, few, through, mistaken, carried, tracked]' in a2
    return b1+a1+'export function gainsaid('+b2.replace('mistaken, carried]','mistaken, carried, tracked]')
cut('gainsaid.ts',g); cut('limits.ts',lambda a,b:a+b)
