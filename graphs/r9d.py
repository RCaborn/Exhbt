import subprocess
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
subprocess.run(['git','-C',R,'checkout','--','draw/index.ts','draw/run.ts','draw/scene.ts'],check=True)
def sub(f,a,b,n=1):
    s=open(R+f).read(); assert s.count(a)==n,(f,s.count(a),a[:120]); open(R+f,'w').write(s.replace(a,b))
sub('draw/scene.ts','''sizes = forms.map((v) => this.size(v)), o = { near: 10, far: 84, grid: 45, upright: true, prefer: [0, -1] as [number, number] }, half''','''sizes = forms.map((v) => this.size(v)), o = { near: 10, far: 84, grid: 45, upright: true, prefer: [0, -1] as [number, number] }, seek = () => { /* below */ }, half''')
s=open(R+'draw/scene.ts').read()
s=s.replace(''', seek = () => { /* below */ }, half''',''', half''')
a='''    for (const [p, i] of some) if (this.room.open(p[0], p[1], 14)) { const wide = this.room.open(p[0], p[1], 24) ? 0 : 15; aim(p, i, "hung", wide); aim(p, i, true, wide + 15); }
    // Other words may stand over the only free part of it. From under it the pointer still goes to nothing else.
    if (cost === Infinity) for (const [p, i] of some) for (const how of [-1, 1] as const) if (this.room.open(p[0], p[1], 14, how)) aim(p, i, how, 0);
    // No part of it is both open and within reach of the words: more headroom may help, and a pointer to where a dot stands would name the dot.
'''
assert s.count(a)==1
b='''    // Where more headroom hasn't helped, a long pointer that stands upright and crosses nothing is better than a name under the graph.
    for (const far of this.last ? [84, 200] : [84]) {
      if (cost < Infinity) break; o.far = far;
      for (const [p, i] of some) if (this.room.open(p[0], p[1], 14)) { const wide = this.room.open(p[0], p[1], 24) ? 0 : 15; aim(p, i, "hung", wide); aim(p, i, true, wide + 15); }
      // Other words may stand over the only free part of it. From under it the pointer still goes to nothing else.
      if (cost === Infinity) for (const [p, i] of some) for (const how of [-1, 1] as const) if (this.room.open(p[0], p[1], 14, how)) aim(p, i, how, 0);
    }
    // No part of it is both open and within reach of the words: more headroom may help, and a pointer to where a dot stands would name the dot.
'''
s=s.replace(a,b); open(R+'draw/scene.ts','w').write(s)
