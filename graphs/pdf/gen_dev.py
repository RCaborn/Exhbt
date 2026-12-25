"""Development graphs with known data. Run with ./venv/bin/python -I"""
import json, os, sys, datetime as dt
import numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as md
from matplotlib.ticker import FuncFormatter, PercentFormatter, StrMethodFormatter
H=os.path.dirname(os.path.abspath(__file__)); T=f'{H}/tests/dev'; os.makedirs(T,exist_ok=True)
man=[]
def pts(x,y): return [[(v.isoformat() if hasattr(v,'isoformat') else float(v)),float(w)] for v,w in zip(x,y)]
def S(name,kind,**k): return dict(name=name,kind=kind,**k)
def G(x,y,series,**k): return dict(x=x,y=y,series=series,**k)
def save(id,fig,graphs,note,want='read',tool='matplotlib'):
    fig.savefig(f'{T}/{id}.pdf'); plt.close(fig)
    t=dict(id=id,file=f'{id}.pdf',tool=tool,note=note,want=want,graphs=graphs)
    json.dump(t,open(f'{T}/{id}.json','w')); man.append(id)
r=np.random.default_rng(7)
# 1
x=r.uniform(0,50,40); y=3+.4*x+r.normal(0,3,40)
f,a=plt.subplots(); a.scatter(x,y); a.set_xlabel('Hours of light'); a.set_ylabel('Height (cm)'); a.set_title('Plants grow with light')
save('m01-scatter',f,[G('linear','linear',[S(None,'points',points=pts(x,y))],xlabel='Hours of light',ylabel='Height (cm)')],'40 points')
# 2
x=np.arange(0,11); y=np.array([2.1,3.5,3.9,5.2,7.7,8.1,9.9,9.5,12.2,13.1,14.8])
f,a=plt.subplots(figsize=(6,3.5)); a.plot(x,y,marker='o'); a.set_xlabel('Week'); a.set_ylabel('Sales')
save('m02-line-markers',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'line with round markers')
# 3
x=np.arange(60); y=np.cumsum(r.normal(0,1,60))+20
f,a=plt.subplots(); a.plot(x,y,color='tab:red'); a.set_ylabel('Index')
save('m03-line-plain',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'line without markers, 60 readings')
# 4
c=['Leeds','York','Hull','Derby','Bath']; v=[23,45.5,12,38,29]
f,a=plt.subplots(); a.bar(c,v,color='teal'); a.set_ylabel('Visitors (000s)')
save('m04-bars',f,[G('category','linear',[S(None,'bars',bars=[[k,w] for k,w in zip(c,v)])])],'five bars')
# 5
c=['Q1','Q2','Q3','Q4']; v1=[12,15,14,20]; v2=[10,18,11,25]
f,a=plt.subplots(); p=np.arange(4); a.bar(p-.2,v1,.4,label='2024'); a.bar(p+.2,v2,.4,label='2025'); a.set_xticks(p,c); a.legend()
save('m05-grouped-bars',f,[G('category','linear',[S('2024','bars',bars=[[k,w] for k,w in zip(c,v1)]),S('2025','bars',bars=[[k,w] for k,w in zip(c,v2)])])],'two groups with a legend')
# 6
x=np.array([1,2,4,8,16.]); y=np.array([.12,.25,.41,.66,.83]); e=np.array([.03,.04,.05,.03,.06])
f,a=plt.subplots(); a.errorbar(x,y,yerr=e,fmt='s',capsize=4); a.set_xlabel('Dose (mg)'); a.set_ylabel('Response')
save('m06-error-bars',f,[G('linear','linear',[S(None,'points',points=pts(x,y),err=[[float(q-w),float(q+w)] for q,w in zip(y,e)])])],'error bars with caps')
# 7
d=r.normal(100,15,400); f,a=plt.subplots(); n,b,_=a.hist(d,bins=14,edgecolor='white'); a.set_xlabel('Score'); a.set_ylabel('Count')
save('m07-histogram',f,[G('linear','linear',[S(None,'hist',bins=[[float(b[i]),float(b[i+1]),float(n[i])] for i in range(len(n))])])],'400 values, 14 bins')
# 8
x=np.arange(1,13); y=3*2.0**x*r.uniform(.8,1.2,12)
f,a=plt.subplots(); a.semilogy(x,y,marker='^'); a.set_xlabel('Day'); a.set_ylabel('Cells')
save('m08-log-y',f,[G('linear','log',[S(None,'line',points=pts(x,y))])],'log y axis, 10 to a power labels')
# 9
x=10**r.uniform(-2,3,50); y=.5*x**.7*10**r.normal(0,.15,50)
f,a=plt.subplots(); a.loglog(x,y,'o',mfc='none'); a.set_xlabel('Mass (kg)'); a.set_ylabel('Rate (W)')
save('m09-log-log',f,[G('log','log',[S(None,'points',points=pts(x,y))])],'both axes log, hollow markers')
# 10
x=[dt.date(2023,1,1)+dt.timedelta(days=30*i) for i in range(24)]; y=50+np.cumsum(r.normal(0,3,24))
f,a=plt.subplots(); a.plot(x,y,marker='o'); a.set_ylabel('Price'); f.autofmt_xdate()
save('m10-dates',f,[G('date','linear',[S(None,'line',points=pts(x,y))])],'dates on x, slanted labels')
# 11
x=np.linspace(0,10,15); y1=np.sin(x)*4+10; y2=x**2
f,(a,b)=plt.subplots(1,2,figsize=(9,3.5)); a.plot(x,y1,'o-'); b.scatter(x,y2,color='purple'); a.set_title('(a) Wave'); b.set_title('(b) Square'); f.tight_layout()
save('m11-two-panels',f,[G('linear','linear',[S(None,'line',points=pts(x,y1))]),G('linear','linear',[S(None,'points',points=pts(x,y2))])],'two panels')
# 12
f,a=plt.subplots(); ss=[]
for nme,mk,cx in (('Control','o',2),('Low dose','s',4),('High dose','^',6)):
    x=r.normal(cx,1,25); y=r.normal(cx*1.5,1.2,25); a.scatter(x,y,label=nme,marker=mk); ss.append(S(nme,'points',points=pts(x,y)))
a.legend(title='Group'); save('m12-legend-3',f,[G('linear','linear',ss)],'three groups, three shapes, a legend')
# 13
with plt.style.context('ggplot'):
    x=np.arange(1990,2021,2); y=r.uniform(20,80,len(x)); z=r.uniform(20,80,len(x)); f,a=plt.subplots(); a.plot(x,y,label='Men'); a.plot(x,z,label='Women',ls='--'); a.grid(True); a.legend()
    save('m13-grid-ggplot',f,[G('linear','linear',[S('Men','line',points=pts(x,y)),S('Women','line',points=pts(x,z))])],'grid, grey panel, a dashed line')
# 14
x=np.arange(2010,2021); y=np.linspace(1.2e6,4.8e6,11)+r.normal(0,1e5,11)
f,a=plt.subplots(); a.plot(x,y,'o-'); a.set_ylabel('Population'); a.set_xticks([2010,2012,2014,2016,2018,2020])
save('m14-offset-1e6',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'trap: 1e6 printed above the axis multiplies every tick')
# 15
x=r.normal(0,1,3000); y=.6*x+r.normal(0,.8,3000)
f,a=plt.subplots(); a.scatter(x,y,s=4,alpha=.4); save('m15-3000-points',f,[G('linear','linear',[S(None,'points',points=pts(x,y))])],'3,000 see-through points')
# 16
f,ax=plt.subplots(2,3,figsize=(9,5),sharex=True,sharey=True); gs=[]
for i,a in enumerate(ax.flat):
    x=np.arange(12); y=r.uniform(0,100,12); a.plot(x,y,marker='.'); a.set_title(f'Site {i+1}'); gs.append(G('linear','linear',[S(None,'line',points=pts(x,y))]))
f.tight_layout(); save('m16-small-multiples',f,gs,'six panels sharing outer tick labels')
# 17
c=['Too slow','Too dear','Hard to use','Other']; v=[41,33,18,8]
f,a=plt.subplots(); a.barh(c,v); a.set_xlabel('% of answers'); f.tight_layout(); save('m17-barh',f,[G('linear','category',[S(None,'bars',bars=[[k,w] for k,w in zip(c,v)])])],'sideways bars')
# 18
c=['A','B','C']; v1=np.array([5,7,3.]);v2=np.array([2,4,6.]); f,a=plt.subplots(); a.bar(c,v1,label='Fixed'); a.bar(c,v2,bottom=v1,label='Variable'); a.legend()
save('m18-stacked',f,[G('category','linear',[S('Fixed','bars',bars=[[k,w] for k,w in zip(c,v1)]),S('Variable','bars',bars=[[k,w] for k,w in zip(c,v2)])])],'stacked bars')
# 19
x=np.linspace(0,20,2000); y=np.exp(-x/8)*np.cos(3*x); f,a=plt.subplots(); a.plot(x,y); save('m19-smooth-2000',f,[G('linear','linear',[S(None,'line',points=pts(x,y),dense=True)])],'2,000 readings; matplotlib thins the path itself')
# 20
x=np.arange(8); f,a=plt.subplots(); a.plot(x,x*2+1,'o-',color='tab:blue'); b=a.twinx(); b.plot(x,900-x*50,'s-',color='tab:red')
save('m20-twin-axes',f,[G('linear','linear',[S(None,'line',points=pts(x,x*2+1)),S(None,'line',points=pts(x,900-x*50))])],'trap: two y axes, code cannot know which line uses which','refuse')
# 21
x=np.arange(0,100,5); y=x**1.2; f,a=plt.subplots(); a.plot(x,y,'o-'); a.invert_yaxis(); a.set_ylabel('Depth (m)')
save('m21-inverted',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'y axis runs downwards')
# 22
x=np.arange(0,30); y=np.cumsum(r.normal(.5,1,30)); f,a=plt.subplots(); a.fill_between(x,y-2,y+2,alpha=.25); a.plot(x,y,label='Mean'); a.legend()
save('m22-band',f,[G('linear','linear',[S('Mean','line',points=pts(x,y))])],'line with a shaded band')
# 23
x=r.uniform(0,10,60); y=r.uniform(0,10,60); f,a=plt.subplots(); sc=a.scatter(x,y,c=x+y,s=r.uniform(10,200,60)); f.colorbar(sc)
save('m23-bubble-colour',f,[G('linear','linear',[S(None,'points',points=pts(x,y))])],'bubbles sized and coloured, with a colour bar')
# 24
f,a=plt.subplots(); a.boxplot([r.normal(5,1,50),r.normal(6,2,50)]); save('m24-boxplot',f,[],'box plot: five-number boxes, not raw points','refuse')
# 25
f,a=plt.subplots(); a.pie([30,45,25],labels=['A','B','C'],autopct='%1.0f%%'); save('m25-pie',f,[],'pie: no axes','refuse')
# 26
f,a=plt.subplots(); a.imshow(r.uniform(0,1,(8,8))); save('m26-heatmap',f,[],'heat map: a picture inside axes','refuse')
# 27
x=np.linspace(-1000,1000,21); f,a=plt.subplots(); a.plot(x,x,'o-'); a.set_yscale('symlog'); save('m27-symlog',f,[],'trap: part log, part linear axis','refuse')
# 28
x=np.arange(2015,2026); y=np.linspace(12500,48000,11)+r.normal(0,2000,11); f,a=plt.subplots(); a.plot(x,y,'o-'); a.yaxis.set_major_formatter(FuncFormatter(lambda v,p:f'£{v:,.0f}'))
save('m28-pounds',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'ticks such as £20,000')
# 29
x=r.uniform(0,10,30); y=2*x+5+r.normal(0,2,30); k=np.polyfit(x,y,1); q=np.array([0,10]); f,a=plt.subplots(); a.scatter(x,y,color='k',label='Readings'); a.plot(q,np.polyval(k,q),'r--',label='Best fit'); a.legend()
save('m29-fit-line',f,[G('linear','linear',[S('Readings','points',points=pts(x,y)),S('Best fit','line',points=pts(q,np.polyval(k,q)))])],'points and a dashed best-fit line')
# 30
x=r.normal(0,1,500); y=r.normal(0,1,500); f,a=plt.subplots(); a.scatter(x,y,rasterized=True); save('m30-raster-points',f,[],'trap: vector axes round a bitmap of the points','refuse')
# 31
x=np.array([1,1,1,2,2,3,4,4,5.]); y=np.array([2,2,2,3,3,1,4,4,5.]); f,a=plt.subplots(); a.scatter(x,y); save('m31-overlap',f,[G('linear','linear',[S(None,'points',points=pts(x,y))])],'points exactly on top of one another')
# 32
x=np.arange(10); y=np.array([1,3,2,5,4,12,6,7,15,8.]); f,a=plt.subplots(); a.plot(x,y,'o-'); a.set_ylim(0,10); save('m32-cut-off',f,[G('linear','linear',[S(None,'line',points=pts(x,y))])],'two readings run off the top of the axis')
# 33
c=['A','B','C','D']; v=[98.2,98.9,97.6,99.1]; f,a=plt.subplots(); a.bar(c,v); a.set_ylim(97,100); a.yaxis.set_major_formatter(PercentFormatter()); save('m33-bars-not-zero',f,[G('category','linear',[S(None,'bars',bars=[[k,w] for k,w in zip(c,v)])])],'bars on an axis that starts at 97%')
# 34
c=['Mon','Tue','Wed','Thu']; v=[3,-2,4,-5]; f,a=plt.subplots(); a.bar(c,v); a.axhline(0,color='k',lw=.8); save('m34-negative-bars',f,[G('category','linear',[S(None,'bars',bars=[[k,w] for k,w in zip(c,v)])])],'bars above and below zero')
# 35
x=np.arange(10); f,a=plt.subplots(); a.plot(x,x**2,'o-'); a.set_yticks([0,20,40,60,80]); a.set_yticklabels(['0','20','45','60','80']); save('m35-bad-label',f,[],'trap: one tick label is wrong on the page','refuse')
# 36
x=np.arange(10); f,a=plt.subplots(); a.plot(x,x**2,'o-'); a.set_yticks([]); a.set_xticks([]); save('m36-no-ticks',f,[],'trap: no numbers on either axis','refuse')
# 37
x=np.array([1,2,3,4,5,6]); f,a=plt.subplots(); ss=[]
for n,cc in (('North','0.2'),('South','0.5'),('East','0.7')):
    y=r.uniform(5,25,6); a.plot(x,y,'o-',color=cc,label=n); ss.append(S(n,'line',points=pts(x,y)))
f.legend(loc='upper center',ncol=3); save('m37-grey-3-lines',f,[G('linear','linear',ss)],'three grey lines, legend above the graph')
# 38
x=np.arange(12); y=r.uniform(10,20,12); f,a=plt.subplots(figsize=(6,4)); a.step(x,y,where='mid'); save('m38-step',f,[G('linear','linear',[S(None,'step',points=pts(x,y))])],'step line')
json.dump(man,open(f'{T}/matplotlib.manifest','w')); print(len(man))
