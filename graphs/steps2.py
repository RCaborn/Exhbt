G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/test/'
def sub(f,pairs):
    p=G+f; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:140])
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
sub('round5-times.mts',[('no more than 999`, worst[2] <= 999','no more than 20`, worst[2] <= 20')])
sub('round5-splits.mts',[('no more than 999 million", far <= 999','no more than 2 million", far <= 2')])
sub('round5-tables.mts',[('5000, 999]','5000, 0.25]'),('1980, 999]','1980, 0.18]'),('104, 999]','104, 0.01]'),('"ward", dp: 2 }), 4800, 999]','"ward", dp: 2 }), 4800, 0.05]'),('2), 4800, 999]','2), 4800, 0.07]')])
sub('round5-behind.mts',[('slowest ${all[all.length - 1]!.toFixed(0)} ms`);','slowest ${all[all.length - 1]!.toFixed(0)} ms, ${Math.max(...looked).toFixed(2)} million rows looked at`);')])
