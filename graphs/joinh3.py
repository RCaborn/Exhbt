import subprocess
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'; f='forms/scale.ts'
t=subprocess.run(['git','-C',R,'show',f':3:{f}'],capture_output=True,check=True).stdout.decode()
a=r"noun = told.rowsAre && !(said1 && /\b(?:statements?|questions?|items?|answers?|rows?)$/i.test(told.rowsAre)) ? low(told.rowsAre) : said1"
b=r"noun = told.rowsAre && !/\b(?:statement|question|item|prompt|answer|response|row|line|sentence|claim|aspect|theme)s?\b/i.test(told.rowsAre) ? low(told.rowsAre) : said1"
assert t.count(a)==1; open(R+f,'w',encoding='utf8').write(t.replace(a,b)); print('ok')
