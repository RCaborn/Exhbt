import random, statistics as st, math, os
random.seed(4242); d=os.path.dirname(os.path.abspath(__file__))
def w(n,s): open(os.path.join(d,n),'w').write(s)
# a: chemistry, wide repeats
rows=[];
for T,base in [(20,182),(30,96),(40,51),(50,27),(60,15)]:
    r=[round(random.gauss(base,base*0.05),1) for _ in range(4)]; rows.append((T,r))
w('a.csv','Temp (C),Trial 1 /s,Trial 2 /s,Trial 3 /s,Trial 4 /s\n'+''.join(f"{T},{','.join(map(str,r))}\n" for T,r in rows))
m={T:st.mean(r) for T,r in rows}
w('a.md',f"""# How temperature changes the rate of the thiosulfate reaction

A-level style practical redone in first year Chemistry. I timed how long a cross under the flask took to disappear.

## Results

At 20 C the cross took a mean of {m[20]:.0f} s to disappear. At 60 C it took {m[60]:.0f} s. The time roughly halved for each 10 C.

## Conclusion

Warmer solutions reacted faster. I only tested up to 60 C.
""")
# b: survey by person, category counts
yr=['First year']*40+['Final year']*36; rs=[]
for i,y in enumerate(yr): rs.append((i+1,y,'Yes' if random.random()<(0.35 if y=='First year' else 0.72) else 'No',random.randint(18,24)))
w('b.csv','resp,Year of study,Uses careers service,Age\n'+''.join(f"{a},{b},{c},{e}\n" for a,b,c,e in rs))
f=sum(1 for r in rs if r[1]=='First year' and r[2]=='Yes'); l=sum(1 for r in rs if r[1]=='Final year' and r[2]=='Yes')
w('b.md',f"""# Who uses the careers service?

I asked 76 students in the library over two days whether they had used the careers service.

{f} of 40 first years had used it, against {l} of 36 final years. I asked whoever was in the library, so people who study at home are missing.

Final years were more likely to have used the service, which may only mean they have had longer to.
""")
# c: training study, paired wide
rs=[]
for i in range(18):
    a=random.gauss(38,5); b=a+random.gauss(3.1,2.6); rs.append((f'R{i+1:02d}',random.choice(['M','F']),round(a,1),round(b,1)))
w('c.csv','Runner,Sex,VO2 pre,VO2 post\n'+''.join(','.join(map(str,r))+'\n' for r in rs))
df=[r[3]-r[2] for r in rs]; up=sum(1 for x in df if x>0)
w('c.md',f"""# Does six weeks of hill running raise VO2 max?

Sports science, year 2. Eighteen club runners did two hill sessions a week for six weeks. I measured VO2 max before and after on the same treadmill.

## Results

VO2 max rose by {st.mean(df):.1f} ml/kg/min on average, from {st.mean([r[2] for r in rs]):.1f} to {st.mean([r[3] for r in rs]):.1f}. {up} of the 18 runners improved.

There was no control group, so I can't say the hills did it.
""")
# d: monthly series
rs=[]
mon=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
for y in (2023,2024):
    for k,mn in enumerate(mon):
        base=210+25*math.sin((k-3)/12*2*math.pi); rs.append((f'{mn} {y}',round(random.gauss(base-(48 if y==2024 else 0),9))))
w('d.csv','Month,Electricity kWh\n'+''.join(f'{a},{b}\n' for a,b in rs))
a=st.mean([r[1] for r in rs[:12]]); b=st.mean([r[1] for r in rs[12:]])
w('d.md',f"""# Cutting the electricity my shared house uses

Building services engineering, personal project. We changed every bulb to LED and put the freezer on a timer on 1 January 2024.

The house used a mean of {a:.0f} kWh a month in 2023 and {b:.0f} kWh a month in 2024. Two of us were away for part of summer 2024, so some of the drop may be that.
""")
