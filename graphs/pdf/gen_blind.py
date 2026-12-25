"""The blind set: written after the reader was tuned on dev, scored once before any change (results kept in log/blind-first.txt)."""
import json, os, datetime as dt, sys
import numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as md, matplotlib.patches as mp
from matplotlib.ticker import FuncFormatter
import seaborn as sns, pandas as pd
import gen_office as O
H=os.path.dirname(os.path.abspath(__file__)); T=f'{H}/tests/blind'; os.makedirs(T,exist_ok=True)
pts=lambda x,y:[[(v.isoformat() if hasattr(v,'isoformat') else float(v)),float(w)] for v,w in zip(x,y)]
S=O.S; G=O.G
def save(id,f,gs,note,want='read',tool='matplotlib',**k): f.savefig(f'{T}/{id}.pdf',**k); plt.close('all'); json.dump(dict(id=id,file=f'{id}.pdf',tool=tool,note=note,want=want,graphs=gs),open(f'{T}/{id}.json','w'))
r=np.random.default_rng(101)
# seaborn
with sns.axes_style('whitegrid'):
    d=pd.DataFrame(dict(bill=r.normal(45,5,90),dep=r.normal(17,2,90),sp=np.repeat(['Adelie','Gentoo','Chinstrap'],30)))
    f,a=plt.subplots(); sns.scatterplot(d,x='bill',y='dep',hue='sp',ax=a)
    save('b01-seaborn-hue',f,[G('linear','linear',[S(s,'points',points=pts(q.bill,q.dep)) for s,q in d.groupby('sp',sort=False)])],'seaborn scatter, white edges, three colours',tool='seaborn')
    c=pd.DataFrame(dict(day=['Thu','Fri','Sat','Sun'],tip=[2.77,2.73,2.99,3.26])); f,a=plt.subplots(); sns.barplot(c,x='day',y='tip',hue='day',ax=a)
    save('b02-seaborn-bars',f,[G('category','linear',[S(None,'bars',bars=[[k,v] for k,v in zip(c.day,c.tip)])])],'seaborn bars, each its own colour',tool='seaborn')
with sns.axes_style('darkgrid'):
    x=np.arange(1950,1961); y=r.uniform(100,400,11); f,a=plt.subplots(); sns.lineplot(x=x,y=y,ax=a); save('b03-seaborn-line',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'seaborn line, no tick marks',tool='seaborn')
    d=pd.DataFrame(dict(m=np.tile([1,2,3,4,5],20),v=r.normal(0,1,100)+np.tile([1,2,3,4,5],20))); f,a=plt.subplots(); sns.regplot(d,x='m',y='v',ax=a,ci=95); k=np.polyfit(d.m,d.v,1)
    save('b04-seaborn-reg',f,[G('linear','linear',[S(None,'points',points=pts(d.m,d.v)),S(None,'line',points=[[1,float(np.polyval(k,1))],[5,float(np.polyval(k,5))]])])],'seaborn regression with a band',tool='seaborn')
# open axes, no box, ticks in
with plt.rc_context({'xtick.direction':'in','ytick.direction':'in','axes.spines.top':False,'axes.spines.right':False}):
    x=np.linspace(0,1,21); y=1/(1+np.exp(-10*(x-.5))); f,a=plt.subplots(); a.plot(x,y,'kx-'); a.set_xlabel('Voltage (V)'); a.set_ylabel('Current (A)'); save('b05-lab-cross',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'lab style, cross markers, open axes')
    f,a=plt.subplots(); a.plot(x,y*100,'k+'); a.plot(x,100-y*100,'k*',ms=9); save('b06-plus-star',f,[G('linear','linear',[S(None,'points',points=pts(x,y*100)),S(None,'points',points=pts(x,100-y*100))])],'plus and star markers, both black, no legend')
# type 42 fonts, rotated page content
with plt.rc_context({'pdf.fonttype':42,'font.family':'serif'}):
    x=r.uniform(-5,5,30); y=x**3+r.normal(0,8,30); f,a=plt.subplots(); a.scatter(x,y,marker='D',c='crimson',edgecolors='k'); a.axhline(0,color='grey',lw=.8); a.axvline(0,color='grey',lw=.8); save('b07-negative',f,[G('linear','linear',[S(None,'points',points=pts(x,y))])],'negative values, zero lines, outlined diamonds')
# centred spines
x=np.linspace(-3,3,13); f,a=plt.subplots(); a.plot(x,x**2-4,'o-'); a.spines['left'].set_position('zero'); a.spines['bottom'].set_position('zero'); a.spines['top'].set_visible(False); a.spines['right'].set_visible(False); save('b08-axes-through-zero',f,[G('linear','linear',[S(None,'line',points=pts(x,x**2-4))])],'axes cross in the middle')
# log bars
f,a=plt.subplots(); a.bar(['A','B','C'],[12,340,9000]); a.set_yscale('log'); save('b09-log-bars',f,[G('category','log',[S(None,'bars',bars=[['A',12],['B',340],['C',9000]])])],'bars on a log axis')
# minus labels / small numbers / offset subtract
x=np.arange(10); y=1e-5*(x+1)*r.uniform(.9,1.1,10); f,a=plt.subplots(); a.plot(x,y,'o-'); save('b10-tiny',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'values of 0.00001, 1e-5 printed above')
y=100000+x*.1; f,a=plt.subplots(); a.plot(x,y,'o-'); save('b11-offset-add',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'trap: +1e5 printed above the axis','refuse')
f,a=plt.subplots(); a.ticklabel_format(useMathText=True); y=(x+1)*2.3e7; a.plot(x,y,'o-'); save('b12-times-ten',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'x10 to the 7 printed above in maths type')
# dates
x=[dt.date(2024,3,1)+dt.timedelta(days=i) for i in range(45)]; y=np.cumsum(r.normal(0,1,45))+30; f,a=plt.subplots(); a.plot(x,y); a.xaxis.set_major_formatter(md.DateFormatter('%d %b %Y')); a.xaxis.set_major_locator(md.DayLocator(interval=10)); f.autofmt_xdate(); save('b13-day-dates',f,[G('date','linear',[S(None,'line',points=pts(x,y))])],'daily readings, 01 Mar 2024 labels')
f,a=plt.subplots(); a.plot(x,y); a.xaxis.set_major_formatter(md.ConciseDateFormatter(a.xaxis.get_major_locator())); save('b14-concise-dates',f,[],'trap: labels mix months and days with no year','refuse')
f,a=plt.subplots(); x2=[dt.date(2024,m,3) for m in range(1,9)]; y2=r.uniform(5,9,8); a.plot(x2,y2,'o-'); a.xaxis.set_major_locator(md.DayLocator(bymonthday=5)); a.xaxis.set_major_formatter(md.DateFormatter('%m/%d/%y')); a.tick_params(axis='x',rotation=90); save('b15-us-dates',f,[G('date','linear',[S(None,'line',points=pts(x2,y2))])],'trap: 02/05/24 could be US or UK dates','refuse')
# points on names
k=['Red','Blue','Green']; f,a=plt.subplots(); P=[]
for q in k:
    for v in r.uniform(1,9,6): P.append([q,float(v)])
a.scatter([p[0] for p in P],[p[1] for p in P]); save('b16-dots-by-name',f,[G('category','linear',[S(None,'points',points=P)])],'six dots over each name')
# grouped bars on years
yy=np.array([2019,2020,2021,2022]); f,a=plt.subplots(); u=[3,5,2,6.5]; w=[4,4.5,3,5]; a.bar(yy-.2,u,.4,label='Home'); a.bar(yy+.2,w,.4,label='Away'); a.set_xticks(yy); a.legend(loc='upper center',bbox_to_anchor=(.5,-.1),ncol=2); f.subplots_adjust(bottom=.2)
save('b17-years-grouped',f,[G('category','linear',[S('Home','bars',bars=[[str(k),v] for k,v in zip(yy,u)]),S('Away','bars',bars=[[str(k),v] for k,v in zip(yy,w)])])],'grouped bars on years, legend underneath')
# bars with value labels + error bars
f,a=plt.subplots(); b=a.bar(['Ctrl','Drug A','Drug B'],[4.2,6.1,8.8],yerr=[.4,.5,.7],capsize=5,color='lightgrey',edgecolor='k'); a.bar_label(b); save('b18-bars-errors',f,[G('category','linear',[S(None,'bars',bars=[['Ctrl',4.2],['Drug A',6.1],['Drug B',8.8]])])],'bars with error bars and printed values')
# inset
x=np.linspace(0,10,20); f,a=plt.subplots(); a.plot(x,x**2,'o-'); i=a.inset_axes([.12,.55,.35,.35]); i.plot(x[:5],x[:5]**2,'s-',color='r'); save('b19-inset',f,[G('linear','linear',[S(None,'line',points=pts(x,x**2))]),G('linear','linear',[S(None,'line',points=pts(x[:5],x[:5]**2))])],'trap: a small graph inside the big one','refuse')
# text notes
x=r.uniform(0,10,20); y=x+r.normal(0,1,20); f,a=plt.subplots(); a.plot(x,y,'o'); a.annotate('Outlier',xy=(x[3],y[3]),xytext=(6,1.5),arrowprops=dict(arrowstyle='->')); a.text(1,9,'R² = 0.93'); save('b20-arrow-note',f,[G('linear','linear',[S(None,'points',points=pts(x,y))])],'an arrow and words inside the graph')
f,a=plt.subplots(); a.plot(x,y,'o'); lab=[a.annotate(f'P{i}',(x[i],y[i]),xytext=(4,-2),textcoords='offset points') for i in range(20)]; save('b21-labelled-points',f,[G('linear','linear',[S(None,'points',points=pts(x,y))])],'every point has a name beside it')
# line only 4 series + legend
f,a=plt.subplots(); ss=[]
for n in 'ABCD': y=np.cumsum(r.normal(0,1,25)); a.plot(range(25),y,label=f'Site {n}'); ss.append(S(f'Site {n}','line',points=pts(range(25),y)))
a.legend(frameon=False); save('b22-four-lines',f,[G('linear','linear',ss)],'four lines, legend with no frame')
# missing readings
x=np.arange(20.); y=r.uniform(3,9,20); y[7:10]=np.nan; f,a=plt.subplots(); a.plot(x,y); ok=~np.isnan(y); save('b23-gap',f,[G('linear','linear',[S(None,'line',points=pts(x[ok],y[ok]))])],'a line with a gap in it')
# clipped bare line
y=np.array([1,2,3,9,4,2,1.]); f,a=plt.subplots(); a.plot(range(7),y,'-'); a.set_ylim(0,5.5); save('b24-line-cut',f,[G('linear','linear',[S(None,'line',points=pts([0,1,2,4,5,6],y[[0,1,2,4,5,6]]))])],'a peak cut off by the top of the axis, no markers')
# horizontal stack, percent
f,a=plt.subplots(figsize=(7,3)); q=np.array([[20,30,50],[35,25,40.],[10,60,30]]); l=np.zeros(3); ss=[]
for i,(n,cc) in enumerate(zip(['Agree','Neither','Disagree'],['#1b9e77','#cccccc','#d95f02'])): a.barh(['Y1','Y2','Y3'],q[:,i],left=l,color=cc,label=n); l+=q[:,i]; ss.append(S(n,'bars',bars=[[k,float(v)] for k,v in zip(['Y1','Y2','Y3'],q[:,i])]))
a.legend(ncol=3,loc='lower center',bbox_to_anchor=(.5,1)); a.set_xlim(0,100); f.tight_layout(); save('b25-survey-stack',f,[G('linear','category',ss)],'survey answers as sideways stacks to 100%')
# overlapping hists
f,a=plt.subplots(); a.hist(r.normal(0,1,200),bins=15,alpha=.5,label='Before'); a.hist(r.normal(1,1,200),bins=15,alpha=.5,label='After'); a.legend(); save('b26-overlapping-hist',f,[],'trap: two see-through histograms on top of one another','refuse')
# area, polar, 3d, contour, violin, waterfall
f,a=plt.subplots(); a.stackplot(range(6),r.uniform(1,4,(3,6)),labels=['a','b','c']); a.legend(); save('b27-area',f,[],'stacked areas','refuse')
f=plt.figure(); a=f.add_subplot(projection='polar'); a.plot(np.linspace(0,6,20),r.uniform(1,3,20)); save('b28-polar',f,[],'round axes','refuse')
f=plt.figure(); a=f.add_subplot(projection='3d'); a.scatter(r.uniform(0,1,30),r.uniform(0,1,30),r.uniform(0,1,30)); save('b29-3d',f,[],'3D scatter','refuse')
X,Y=np.meshgrid(np.linspace(-2,2,40),np.linspace(-2,2,40)); f,a=plt.subplots(); a.contour(X,Y,np.exp(-X**2-Y**2)); save('b30-contour',f,[],'contour lines are not data lines','refuse')
f,a=plt.subplots(); a.violinplot([r.normal(0,1,80),r.normal(1,1,80)]); save('b31-violin',f,[],'violin plot','refuse')
f,a=plt.subplots(); v=np.array([5,3,-2,4]); st=np.concatenate([[0],np.cumsum(v)[:-1]]); a.bar(list('ABCD'),v,bottom=st); save('b32-waterfall',f,[],'trap: bars that float','refuse')
# broken axis
f,(a,b)=plt.subplots(2,1,sharex=True); a.plot(range(8),[1,2,1,90,2,95,1,2],'o'); b.plot(range(8),[1,2,1,90,2,95,1,2],'o'); a.set_ylim(80,100); b.set_ylim(0,5); a.spines.bottom.set_visible(False); b.spines.top.set_visible(False); a.xaxis.tick_top(); a.tick_params(labeltop=False); save('b33-broken-axis',f,[G('linear','linear',[S(None,'points',points=[[3,90],[5,95]])]),G('linear','linear',[S(None,'points',points=[[0,1],[1,2],[2,1],[4,2],[6,1],[7,2]])])],'axis broken in two')
# comma decimals; thousand spaces; negative brackets; M suffix
x=np.arange(6); y=np.array([1.2,3.4,2.2,5.1,4.4,6.0]); f,a=plt.subplots(); a.plot(x,y*1e6,'o-'); a.yaxis.set_major_formatter(FuncFormatter(lambda v,p:f'{v/1e6:.1f}M')); save('b34-M-suffix',f,[G('linear','linear',[S(None,'line',points=pts(x,y*1e6))])],'ticks such as 2.5M')
f,a=plt.subplots(); a.plot(x,y,'o-'); a.yaxis.set_major_formatter(FuncFormatter(lambda v,p:f'{v:.1f}'.replace('.',','))); save('b35-comma-decimal',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'decimal commas')
f,a=plt.subplots(); a.plot(x,(y-3)*1000,'o-'); a.yaxis.set_major_formatter(FuncFormatter(lambda v,p:f'({abs(v):,.0f})' if v<0 else f'{v:,.0f}')); save('b36-brackets',f,[],'trap: accountants\' brackets for negatives','read' if False else 'refuse')
# date x with bars; hist density step
f,a=plt.subplots(); n,b,_=a.hist(r.normal(10,2,300),bins=20,histtype='step',density=True); save('b37-hist-outline',f,[G('linear','linear',[S(None,'step',points=[[float((b[i]+b[i+1])/2),float(n[i])] for i in range(20)])])],'outline-only histogram, read as steps')
# secondary legend title & marker-only errorbar two series
x=np.arange(1,6); f,a=plt.subplots(); ss=[]
for n,o in (('Soil',0),('Sand',.08)):
    y=r.uniform(2,8,5); e=r.uniform(.2,.6,5); a.errorbar(x+o,y,yerr=e,marker='o',capsize=3,label=n); ss.append(S(n,'line',points=pts(x+o,y),err=[[float(p-q),float(p+q)] for p,q in zip(y,e)]))
a.legend(title='Ground'); save('b38-two-error-lines',f,[G('linear','linear',ss)],'two lines with error bars and a legend')
# non-graphs
f,a=plt.subplots(); a.axis('off'); tb=a.table(cellText=[[f'{v:.1f}' for v in q] for q in r.uniform(0,9,(6,4))],colLabels=list('ABCD'),rowLabels=['1','2','3','4','5','6'],loc='center'); save('n01-table',f,[],'a ruled table of numbers','refuse')
f,a=plt.subplots(); a.axis('off')
for i,t in enumerate(['Collect','Clean','Model','Check']): a.add_patch(mp.FancyBboxPatch((.05+.24*i,.4),.16,.2,boxstyle='square')); a.text(.13+.24*i,.5,t,ha='center'); 
for i in range(3): a.annotate('',xy=(.29+.24*i,.5),xytext=(.21+.24*i,.5),arrowprops=dict(arrowstyle='->'))
save('n02-flow',f,[],'a flow diagram','refuse')
f,a=plt.subplots(figsize=(3,3)); a.axis('off'); a.add_patch(mp.Rectangle((.1,.1),.3,.8,color='navy')); a.add_patch(mp.Rectangle((.5,.1),.3,.5,color='teal')); a.text(.1,.95,'NORTHBANK 24'); save('n03-logo',f,[],'a logo made of two bars','refuse')
f,a=plt.subplots(); a.axis('off'); 
for i in range(6):
    s=dt.date(2025,1,1)+dt.timedelta(days=i*12); a.barh(i,20,left=i*12)
save('n04-gantt-bare',f,[],'a Gantt with no axis','refuse')
f,a=plt.subplots(); a.barh(['Plan','Build','Test','Ship'],[3,5,2,1],left=[0,3,8,10]); a.set_xlabel('Week'); save('n05-gantt-axis',f,[],'trap: a Gantt chart with a week axis','refuse')
# Office, new data
r2=np.random.default_rng(55)
cats=['Under 18','18 to 24','25 to 34','35 to 44','45 and over']; v=[12.5,48,33.2,17.9,6]
def bar(w,**k):
    c=O.BarChart(); 
    for q,z in k.items(): setattr(c,q,z)
    c.title='Visits by age'; c.y_axis.title='Visits'; c.add_data(O.Reference(w,min_col=2,min_row=1,max_row=6),titles_from_data=True); c.set_categories(O.Reference(w,min_col=1,min_row=2,max_row=6)); c.legend=None; return c
O.sheet(T,'y01-ages',[['a','Visits']]+[[a,b] for a,b in zip(cats,v)],lambda w:bar(w,type='col'),[G('category','linear',[S(None,'bars',bars=[[a,b] for a,b in zip(cats,v)])])],'Excel columns, long names')
O.sheet(T,'y02-3-scatter',[['t','A','B','C']]+[[float(i)]+[float(q) for q in r2.uniform(0,900,3)] for i in range(12)],lambda w:O.scatter(w,12,True,3,'square'),[],'x')
from openpyxl import load_workbook
ws=load_workbook(f'{H}/src/y02-3-scatter.xlsx').worksheets[-1]; R=[list(q) for q in ws.iter_rows(min_row=2,values_only=True)]
O.truth(T,'y02-3-scatter',[G('linear','linear',[S(n,'line',points=[[q[0],q[j+1]] for q in R]) for j,n in enumerate('ABC')])],'Excel scatter, three sets with lines','Excel chart, PDF by LibreOffice')
def cut(w): c=O.scatter(w,12,True,1); c.y_axis.scaling.max=600; c.y_axis.scaling.min=0; c.series[0].marker.symbol='none'; return c
z=[[float(i),float(q)] for i,q in enumerate([100,220,310,900,410,380,820,210,150,120,90,60])]
O.sheet(T,'y03-cut-line',[['t','A']]+z,cut,[G('linear','linear',[S('A','line',points=[q for q in z if q[1]<=600])])],'trap: an Excel line cut off at the top')
O.docx(T,'y04-word-bars','bar',['North','South','East'],{'Cost':[1250,980,1410]},'Word sideways bars')
def area(w): c=O.AreaChart(); c.add_data(O.Reference(w,min_col=2,min_row=1,max_row=6),titles_from_data=True); c.set_categories(O.Reference(w,min_col=1,min_row=2,max_row=6)); return c
O.sheet(T,'y05-area',[['a','Visits']]+[[a,b] for a,b in zip(cats,v)],area,[],'Excel area chart','refuse')
print(len([f for f in os.listdir(T) if f.endswith('.pdf')]))
