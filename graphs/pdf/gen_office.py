"""Excel, Word and PowerPoint charts turned into PDF by LibreOffice, with known data. dev and blind sets."""
import json, os, subprocess, datetime as dt, sys, io, copy
import numpy as np
from openpyxl import Workbook
from openpyxl.chart import ScatterChart, LineChart, BarChart, AreaChart, PieChart, Reference, Series
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.chart.axis import DateAxis
H=os.path.dirname(os.path.abspath(__file__)); SRC=f'{H}/src'
def S(name,kind,**k): return dict(name=name,kind=kind,**k)
def G(x,y,series,**k): return dict(x=x,y=y,series=series,**k)
def convert(path,out):
    subprocess.run(['soffice',f'-env:UserInstallation=file://{H}/lo-profile','--headless','--convert-to','pdf','--outdir',out,path],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=240)
def truth(T,id,graphs,note,tool,want='read'):
    json.dump(dict(id=id,file=f'{id}.pdf',tool=tool,note=note,want=want,graphs=graphs),open(f'{T}/{id}.json','w'))
def on(ch):
    ch.x_axis.delete=False; ch.y_axis.delete=False; return ch
def sheet(T,id,rows,make,graphs,note,want='read'):
    wb=Workbook(); ws=wb.active
    for r in rows: ws.append(r)
    ch=on(make(ws)) if not id.endswith('pie') else make(ws)
    cs=wb.create_sheet('Chart'); cs.add_chart(ch,'A1'); wb.move_sheet('Chart',-1)
    p=f'{SRC}/{id}.xlsx'; wb.save(p); convert(p,T); truth(T,id,graphs,note,'Excel chart, PDF by LibreOffice',want)
def scatter(ws,n,lines=False,cols=1,mk='circle'):
    c=ScatterChart(); c.style=13; c.title='Reading against time'; c.x_axis.title='Time (s)'; c.y_axis.title='Reading'; c.scatterStyle='lineMarker'
    for j in range(cols):
        s=Series(Reference(ws,min_col=2+j,min_row=1,max_row=n+1),Reference(ws,min_col=1,min_row=2,max_row=n+1),title_from_data=True); s.marker.symbol=mk; s.smooth=False
        if not lines:
            s.graphicalProperties.line.noFill=True; s.marker.size=7; s.marker.graphicalProperties=GraphicalProperties(solidFill='4472C4'); s.marker.graphicalProperties.line.solidFill='4472C4'
        c.series.append(s)
    return c
def dev():
    T=f'{H}/tests/dev'; r=np.random.default_rng(3)
    x=np.sort(r.uniform(0,40,25)); y=2*x+r.normal(0,5,25)
    sheet(T,'x01-scatter',[['t','Reading']]+[[float(a),float(b)] for a,b in zip(x,y)],lambda w:scatter(w,25),[G('linear','linear',[S('Reading','points',points=[[float(a),float(b)] for a,b in zip(x,y)])])],'Excel scatter')
    z=y[::-1]*.5
    sheet(T,'x02-scatter-lines',[['t','North','South']]+[[float(a),float(b),float(c)] for a,b,c in zip(x,y,z)],lambda w:scatter(w,25,True,2),[G('linear','linear',[S('North','line',points=[[float(a),float(b)] for a,b in zip(x,y)]),S('South','line',points=[[float(a),float(b)] for a,b in zip(x,z)])])],'Excel scatter joined by lines, two series')
    cats=['Jan','Feb','Mar','Apr','May','Jun']; v=[120,135,128,160,172,181]; u=[90,95,110,105,130,150]
    def line(w,smooth=False):
        c=LineChart(); c.title='Orders'; c.add_data(Reference(w,min_col=2,max_col=3,min_row=1,max_row=7),titles_from_data=True); c.set_categories(Reference(w,min_col=1,min_row=2,max_row=7))
        for q in c.series: q.smooth=smooth
        return c
    rows=[['m','Web','Shop']]+[[a,b,c] for a,b,c in zip(cats,v,u)]
    sheet(T,'x03-line',rows,line,[G('category','linear',[S('Web','line',cat=[[a,b] for a,b in zip(cats,v)]),S('Shop','line',cat=[[a,b] for a,b in zip(cats,u)])])],'Excel line chart on month names')
    sheet(T,'x10-line-smoothed',rows,lambda w:line(w,True),[G('category','linear',[S('Web','line',cat=[[a,b] for a,b in zip(cats,v)]),S('Shop','line',cat=[[a,b] for a,b in zip(cats,u)])])],'Excel line chart with smoothed lines')
    def bar(w,**k):
        c=BarChart(); 
        for q,z in k.items(): setattr(c,q,z)
        c.title='Orders by month'; c.add_data(Reference(w,min_col=2,max_col=3,min_row=1,max_row=7),titles_from_data=True); c.set_categories(Reference(w,min_col=1,min_row=2,max_row=7)); return c
    bs=[S('Web','bars',bars=[[a,b] for a,b in zip(cats,v)]),S('Shop','bars',bars=[[a,b] for a,b in zip(cats,u)])]
    sheet(T,'x04-columns',rows,lambda w:bar(w,type='col'),[G('category','linear',bs)],'Excel clustered columns')
    sheet(T,'x05-bars',rows,lambda w:bar(w,type='bar'),[G('linear','category',bs)],'Excel sideways bars')
    sheet(T,'x06-stacked',rows,lambda w:bar(w,type='col',grouping='stacked',overlap=100),[G('category','linear',bs)],'Excel stacked columns')
    def pie(w):
        c=PieChart(); c.add_data(Reference(w,min_col=2,min_row=1,max_row=7),titles_from_data=True); c.set_categories(Reference(w,min_col=1,min_row=2,max_row=7)); return c
    sheet(T,'x07-pie',rows,pie,[],'Excel pie','refuse')
    def logy(w):
        c=scatter(w,8,True); c.y_axis.scaling.logBase=10; return c
    xs=list(range(1,9)); ys=[3,11,28,95,310,900,3200,9100]
    sheet(T,'x08-log',[['t','Count']]+[[a,b] for a,b in zip(xs,ys)],logy,[G('linear','log',[S('Count','line',points=[[a,b] for a,b in zip(xs,ys)])])],'Excel scatter with a log axis')
    ds=[dt.date(2024,1,1)+dt.timedelta(days=i*7) for i in range(20)]; ys=[float(50+i+r.normal(0,3)) for i in range(20)]
    def dates(w):
        for row in w.iter_rows(min_row=2,max_row=21,max_col=1):
            row[0].number_format='yyyy-mm-dd'
        c=LineChart(); c.add_data(Reference(w,min_col=2,min_row=1,max_row=21),titles_from_data=True); c.set_categories(Reference(w,min_col=1,min_row=2,max_row=21)); c.x_axis=DateAxis(crossAx=100); c.x_axis.number_format='d-mmm-yy'; c.x_axis.majorTimeUnit='months'; c.y_axis.crossAx=500; return c
    sheet(T,'x09-dates',[['d','Price']]+[[a,b] for a,b in zip(ds,ys)],dates,[G('date','linear',[S('Price','line',points=[[a.isoformat(),b] for a,b in zip(ds,ys)])])],'Excel line chart with a date axis')
    docx(T,'w01-word-columns','col',cats[:4],{'Before':[12,15,9,14],'After':[18,21,17,22.5]},'Word file with a real column chart')
    docx(T,'w02-word-line','line',cats,{'Speed':[3.2,3.9,4.4,4.1,5.6,6.3]},'Word file with a real line chart')
def docx(T,id,kind,cats,data,note):
    """A native Word chart: python-pptx writes the chart part, which has the same format in Word."""
    from pptx.chart.data import CategoryChartData
    from pptx.enum.chart import XL_CHART_TYPE as X
    from pptx.chart.xmlwriter import ChartXmlWriter
    from docx import Document
    from docx.opc.part import Part
    from docx.opc.packuri import PackURI
    from docx.oxml import parse_xml
    cd=CategoryChartData(); cd.categories=cats
    for k,v in data.items(): cd.add_series(k,v)
    t={'col':X.COLUMN_CLUSTERED,'line':X.LINE_MARKERS,'bar':X.BAR_CLUSTERED}[kind]
    xml=ChartXmlWriter(t,cd).xml.encode()
    if len(data)>1: xml=xml.replace(b'</c:plotArea>',b'</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>')
    d=Document(); d.add_heading('Results',1); d.add_paragraph('The trial ran for one term and every reading was taken by hand at the same time of day. '*3)
    part=Part(PackURI('/word/charts/chart1.xml'),'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',xml,d.part.package)
    rid=d.part.relate_to(part,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart')
    p=d.add_paragraph(); run=p.add_run()
    run._r.append(parse_xml(f'''<w:drawing xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="5000000" cy="2900000"/><wp:docPr id="1" name="Chart 1"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="{rid}"/></a:graphicData></a:graphic></wp:inline></w:drawing>'''))
    d.add_paragraph('Figure 1: Result by month, measured in the lab.'); d.add_paragraph('The next section compares these with last year. '*6)
    f=f'{SRC}/{id}.docx'; d.save(f); convert(f,T)
    if kind=='line': ss=[S(k,'line',cat=[[a,b] for a,b in zip(cats,v)]) for k,v in data.items()]
    else: ss=[S(k,'bars',bars=[[a,b] for a,b in zip(cats,v)]) for k,v in data.items()]
    truth(T,id,[G('linear' if kind=='bar' else 'category','category' if kind=='bar' else 'linear',ss,caption='Figure 1: Result by month, measured in the lab.')],note,'Word chart, PDF by LibreOffice')
if __name__=='__main__': dev()
