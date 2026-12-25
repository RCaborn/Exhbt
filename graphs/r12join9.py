G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
s=open(G+'test/r12-a-own.mts',encoding='utf8').read()
print('\n'.join(s.split('\n')[:9]))
t=open(G+'test/r12-c-people.mts',encoding='utf8').read().split('\n')
print('\n'.join(t[360:382]))
