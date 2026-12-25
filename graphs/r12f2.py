import subprocess
repo='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8'; f='forms/curve/plane.ts'
s=subprocess.run(['git','-C',repo,'show',':2:'+f],capture_output=True,check=True).stdout.decode()
def put(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
put('import { cap, colOf,','import { wordsFor, cap, colOf,')
put('cap(plainName(c.name))','cap(wordsFor(c))'); put('low(plainName(c.name))','low(wordsFor(c))'); put('cap(plainName(by.name))','cap(wordsFor(by))',2)
open(repo+'/'+f,'w',encoding='utf8').write(s); print('written', s.count('plainName('))
