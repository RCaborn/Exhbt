import subprocess
repo='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8'; f='forms/curve/plane.ts'
s=subprocess.run(['git','-C',repo,'show',':2:'+f],capture_output=True,check=True).stdout.decode()
def put(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
import re
print([m.group(0) for m in re.finditer(r'.{40}plainName\([^)]*\).{20}',s)])
print(s[:260])
