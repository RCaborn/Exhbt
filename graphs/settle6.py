import re,sys
f,how=sys.argv[1],sys.argv[2]
s=open(f,encoding='utf-8').read(); C=re.compile(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',re.S)
ms=C.findall(s); assert len(ms)==1,(f,len(ms)); a,b=ms[0]
if how=='imports': new=a+''.join(l+'\n' for l in b.splitlines() if 'tells' in l)
elif how=='singly':
    la,lb=a.splitlines(),b.splitlines(); assert len(la)==len(lb)==2,(la,lb); new=lb[0]+'\n'+la[1]+'\n'
elif how=='doubted':
    lb=b.splitlines(); assert 'const doubted' in a.splitlines()[-1],a[-300:]; new='\n'.join(lb[:-1])+'\n'+a.splitlines()[-1]+'\n'
print('OURS'); print(a[:1500]); print('THEIRS'); print(b[:1500]); print('NEW'); print(new[:2600])
s=C.sub(lambda m:new,s); open(f,'w',encoding='utf-8').write(s)
