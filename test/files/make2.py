import random, statistics as st, math, os
random.seed(99); d=os.path.dirname(os.path.abspath(__file__))
def w(n,s): open(os.path.join(d,n),'w').write(s)
rs=[]
for f,mu in [('None',14.2),('Compost',18.9),('Liquid feed',19.6)]:
    for p in range(12): rs.append((f,p+1,round(random.gauss(mu,2.1),1)))
w('e.csv','Feed,Pot,Height gain (cm)\n'+''.join(f"{a},{b},{c}\n" for a,b,c in rs)); m={f:st.mean([r[2] for r in rs if r[0]==f]) for f in ('None','Compost','Liquid feed')}
w('e.md',f"# Which feed makes basil grow most?\n\nHorticulture, year 1. I grew 36 basil plants in the same light for five weeks, 12 on each feed.\n\n## Results\n\nPlants with no feed grew {m['None']:.1f} cm on average. Compost gave {m['Compost']:.1f} cm and liquid feed {m['Liquid feed']:.1f} cm. The two feeds were too close to call.\n\n## What I'd change\n\nI'd weigh the plants as well.\n")
rs=[]
for i in range(44):
    x=max(0.4,random.gauss(3.4,1.4)); rs.append((i+1,round(x,1),round(8.6-0.42*x+random.gauss(0,.55),1),random.choice(['Android','iPhone'])))
w('f.csv','id,evening_screen_hrs,sleep_hrs,phone\n'+''.join(','.join(map(str,r))+'\n' for r in rs))
X=[r[1] for r in rs];Y=[r[2] for r in rs];mx,my=st.mean(X),st.mean(Y);sl=sum((x-mx)*(y-my) for x,y in zip(X,Y))/sum((x-mx)**2 for x in X);r=st.correlation(X,Y)
w('f.md',f"# Evening screen time and sleep\n\nPsychology, year 1. 44 students logged their evening screen time and their sleep for one night.\n\nMore screen time went with less sleep (r = {r:.2f}). Each extra hour on a screen went with {abs(sl):.2f} hours less sleep. It's one night each and self-reported, so I can't say which way round it works.\n")
import datetime
rs=[];t=datetime.date(2025,4,7)
for i in range(63):
    q=t+datetime.timedelta(i); ex=datetime.date(2025,5,12)<=q<=datetime.date(2025,5,25); rs.append((q.strftime('%d/%m/%Y'),round((410 if q.weekday()<5 else 160)*(1.8 if ex else 1)*random.gauss(1,.07)),ex))
w('g.csv','Date,Gate count\n'+''.join(f"{a},{b}\n" for a,b,_ in rs)); a=st.mean([r[1] for r in rs if r[2]]); b=st.mean([r[1] for r in rs if not r[2]]); mxd=max(rs,key=lambda r:r[1])
w('g.md',f"# How busy is the library?\n\nI worked on the library desk and used the gate counter for nine weeks.\n\nFrom 12 to 25 May, the two exam weeks, the library had {a:.0f} visits a day on average. The rest of the time it had {b:.0f}. The busiest day had {mxd[1]} visits.\n\nI recommended opening the second floor in exam weeks.\n")
rs=[]
for g,p in [('Weekly',[.03,.12,.35,.38,.12]),('Less often',[.14,.32,.36,.15,.03])]:
    for i in range(58 if g=='Weekly' else 47): rs.append((g,random.choices([1,2,3,4,5],p)[0]))
random.shuffle(rs); A=st.mean([r[1] for r in rs if r[0]=='Weekly']);B=st.mean([r[1] for r in rs if r[0]!='Weekly'])
w('h.csv','How often do you use it?,How reliable is it? (1-5)\n'+''.join(f"{a},{b}\n" for a,b in rs))
w('h.md',f"# Do people who use the wiki more trust it more?\n\nHistory, year 3. 105 students answered a short survey.\n\nWeekly users rated its reliability {A:.1f} out of 5 on average, against {B:.1f} for the rest. The students chose to answer, so the sample may lean towards people with strong views.\n")
