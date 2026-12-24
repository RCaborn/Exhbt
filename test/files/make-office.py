"""Word, PowerPoint and Excel files with charts and tables in them, by python-docx, python-pptx, XlsxWriter and openpyxl.
Run with the Python that has them: python test/files/make-office.py"""
import io, os, re, zipfile
import docx, xlsxwriter, openpyxl
from pptx import Presentation
from pptx.chart.data import CategoryChartData, XyChartData, BubbleChartData
from pptx.enum.chart import XL_CHART_TYPE as T
from pptx.util import Inches
d = os.path.dirname(os.path.abspath(__file__)); at = lambda n: os.path.join(d, n)
box = (Inches(1), Inches(1.5), Inches(8), Inches(5))
ERR = lambda ref, vals: f'<c:errBars><c:errDir val="y"/><c:errBarType val="both"/><c:errValType val="cust"/><c:noEndCap val="0"/>' + "".join(f'<c:{k}><c:numRef><c:f>Sheet1!$D$2:$D$4</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="{len(v)}"/>' + "".join(f'<c:pt idx="{i}"><c:v>{x}</c:v></c:pt>' for i, x in enumerate(v)) + f'</c:numCache></c:numRef></c:{k}>' for k, v in vals.items()) + '</c:errBars>'

def titled(chart, title, x=None, y=None):
    chart.has_title = bool(title)
    if title: chart.chart_title.text_frame.text = title
    if x: chart.category_axis.has_title = True; chart.category_axis.axis_title.text_frame.text = x
    if y: chart.value_axis.has_title = True; chart.value_axis.axis_title.text_frame.text = y

def small(p, name):
    """Saved without the layouts and the picture no slide here uses, to keep the file little."""
    used = {q.slide_layout.part.partname for q in p.slides}
    for l in list(p.slide_layouts):
        if l.part.partname not in used: p.slide_layouts.remove(l)
    for k, rel in list(p.part.package._rels.items()):
        if "thumbnail" in rel.reltype: p.part.package._rels.pop(k)
    b = io.BytesIO(); p.save(b); z = zipfile.ZipFile(b); out = zipfile.ZipFile(at(name), "w", zipfile.ZIP_DEFLATED, compresslevel=9)
    for n in z.namelist(): out.writestr(n, z.read(n))
    out.close()

def deck():
    p = Presentation()
    s = p.slides.add_slide(p.slide_layouts[5]); s.shapes.title.text = "Compost raised the yield of tomatoes"
    c = CategoryChartData(); c.categories = ["Bed A", "Bed B", "Bed C"]; c.add_series("Compost", (4.2, 5.1, 4.8)); c.add_series("No compost", (3.1, 3.3, 2.9))
    titled(s.shapes.add_chart(T.COLUMN_CLUSTERED, *box, c).chart, "Yield by bed", "Bed", "Yield (kg)")
    s = p.slides.add_slide(p.slide_layouts[5]); s.shapes.title.text = "Light and growth"
    x = XyChartData()
    for name, pts in (("Basil", [(10, 1.2), (20, 2.5), (35, 3.9)]), ("Mint", [(12, 0.8), (25, 1.9), (40, 3.1), (55, 3.6)])):
        q = x.add_series(name)
        for a, b in pts: q.add_data_point(a, b)
    titled(s.shapes.add_chart(T.XY_SCATTER, *box, x).chart, "", "Light (klx)", "Growth (cm)")
    s = p.slides.add_slide(p.slide_layouts[5]); s.shapes.title.text = "Falls on four wards"
    t = s.shapes.add_table(5, 3, *box).table
    for r, row in enumerate([("Ward", "Before", "After"), ("Ash", "9", "5"), ("Beech", "12", "7"), ("Cedar", "8", "8"), ("Elm & Oak", "11", "4")]):
        for k, v in enumerate(row): t.cell(r, k).text = v
    s.notes_slide.notes_text_frame.text = "Falls dropped on three of the four wards."
    s = p.slides.add_slide(p.slide_layouts[5]); s.shapes.title.text = "Scores by year and test"
    t = s.shapes.add_table(4, 5, *box).table
    for r, row in enumerate([("Group", "2023", "", "2024", ""), ("", "Test 1", "Test 2", "Test 1", "Test 2"), ("Red", "41", "44", "47", "52"), ("Blue", "39", "40", "45", "49")]):
        for k, v in enumerate(row): t.cell(r, k).text = v
    t.cell(0, 1).merge(t.cell(0, 2)); t.cell(0, 3).merge(t.cell(0, 4)); t.cell(0, 0).merge(t.cell(1, 0))
    s = p.slides.add_slide(p.slide_layouts[5]); s.shapes.title.text = "Towns"
    b = BubbleChartData(); q = b.add_series("Towns")
    for v in ((10, 3.2, 5), (20, 4.1, 9), (30, 6.3, 2)): q.add_data_point(*v)
    titled(s.shapes.add_chart(T.BUBBLE, *box, b).chart, "Rent by distance", "Distance (km)", "Rent")
    small(p, "deck.pptx")

def chart_part(kind, c, title, x, y, edit=lambda s: s):
    """One chart made by python-pptx: its XML and the workbook behind it."""
    p = Presentation(); s = p.slides.add_slide(p.slide_layouts[6]); g = s.shapes.add_chart(kind, *box, c); titled(g.chart, title, x, y)
    b = io.BytesIO(); p.save(b); z = zipfile.ZipFile(b); n = next(q for q in z.namelist() if q.startswith("ppt/charts/chart")); e = next(q for q in z.namelist() if "embeddings" in q)
    return edit(z.read(n).decode()), z.read(e)

def word():
    """A Word report with three charts in it, joined the way Word joins them."""
    r = docx.Document(); r.add_heading("Does a longer warm-up help?", 1); r.add_paragraph("Twelve runners tried three warm-ups. The mean sprint fell from 4.9 s to 4.4 s.")
    c = CategoryChartData(number_format="0.00"); c.categories = ["None", "5 min", "15 min"]; c.add_series("Mean sprint", (4.9, 4.6, 4.4))
    one = chart_part(T.COLUMN_CLUSTERED, c, "Mean sprint time by warm-up", "Warm-up", "Sprint time (s)", lambda s: s.replace("<c:cat>", ERR("", {"plus": [0.21, 0.18, 0.15], "minus": [0.21, 0.18, 0.15]}) + "<c:cat>", 1))
    c = CategoryChartData(); y = c.add_category("2023"); y.add_sub_category("Spring"); y.add_sub_category("Summer"); y = c.add_category("2024"); y.add_sub_category("Spring"); y.add_sub_category("Summer"); c.add_series("Visitors", (120, 340, 150, 410))
    two = chart_part(T.COLUMN_CLUSTERED, c, "Visitors by season", None, "Visitors")
    import datetime as dt
    c = CategoryChartData(number_format="0%"); c.categories = [dt.date(2024, m, 1) for m in (1, 2, 3, 4)]; c.add_series("Attendance", (0.81, 0.845, 0.9, 0.93)); c.add_series("Target", (0.9, 0.9, 0.9, 0.9))
    three = chart_part(T.LINE, c, "Attendance", "Month", None)
    for _ in range(3): r.add_paragraph("CHART")
    b = io.BytesIO(); r.save(b); z = zipfile.ZipFile(b); out = zipfile.ZipFile(at("report-charts.docx"), "w", zipfile.ZIP_DEFLATED, compresslevel=9)
    for n in z.namelist():
        if "thumbnail" in n or "stylesWithEffects" in n or "customXml" in n: continue
        x = z.read(n)
        if n == "_rels/.rels": x = re.sub(rb'<Relationship [^>]*thumbnail[^>]*/>', b"", x)
        if n.endswith('document.xml.rels'): x = re.sub(rb'<Relationship [^>]*(?:stylesWithEffects|customXml)[^>]*/>', b"", x)
        if n.startswith('[Content'): x = re.sub(rb'<Override [^>]*(?:stylesWithEffects|customXml)[^>]*/>', b"", x)
        if n == "word/document.xml":
            s = x.decode()
            # drawn in the order 2, 1, 3, so the page's order and the files' order differ
            for k in (2, 1, 3): s = s.replace("<w:t>CHART</w:t>", f'<w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="5000000" cy="3000000"/><wp:docPr id="{k}" name="Chart {k}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdC{k}"/></a:graphicData></a:graphic></wp:inline></w:drawing>', 1)
            x = s.encode()
        if n == "word/_rels/document.xml.rels": x = x.decode().replace("</Relationships>", "".join(f'<Relationship Id="rIdC{k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart{k}.xml"/>' for k in (1, 2, 3)) + "</Relationships>").encode()
        if n == "[Content_Types].xml": x = x.decode().replace("</Types>", '<Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>' + "".join(f'<Override PartName="/word/charts/chart{k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>' for k in (1, 2, 3)) + "</Types>").encode()
        out.writestr(n, x)
    for k, (xml, sheet) in enumerate((one, two, three), 1):
        if k == 1: # the readings behind the means, kept on the sheet under the chart
            w = openpyxl.Workbook(); h = w.active; h.append(["Runner", "Warm-up", "Sprint (s)"])
            for i in range(12): h.append([f"R{i + 1}", ["None", "5 min", "15 min"][i % 3], round([4.9, 4.6, 4.4][i % 3] + ((i * 7) % 5 - 2) / 10 + i / 1000, 3)])
            q = io.BytesIO(); w.save(q); sheet = q.getvalue()
        out.writestr(f"word/charts/chart{k}.xml", xml)
        if k > 1: continue # the other two were copied in as pictures of their numbers, with no sheet
        out.writestr(f"word/embeddings/Microsoft_Excel_Sheet{k}.xlsx", sheet)
        out.writestr(f"word/charts/_rels/chart{k}.xml.rels", f'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/Microsoft_Excel_Sheet{k}.xlsx"/></Relationships>')
    out.close()

def book():
    """A workbook whose first chart repeats its sheet, and whose second draws a sheet that is hidden."""
    w = xlsxwriter.Workbook(at("charts.xlsx")); a = w.add_worksheet("Plants"); h = w.add_worksheet("Working")
    for r, row in enumerate([("Week", "Height (cm)"), (1, 2.1), (2, 3.4), (3, 5.2), (4, 7.7)]): a.write_row(r, 0, row)
    for r, row in enumerate([("Dose", "Reaction (ms)", "SE up", "SE down"), (0, 412, 11, 9), (5, 377, 14, 12), (10, 351, 8, 7), (20, 349, 10, 10)]): h.write_row(r, 0, row)
    h.hide(); c = w.add_chart({"type": "line"}); c.add_series({"name": "=Plants!$B$1", "categories": "=Plants!$A$2:$A$5", "values": "=Plants!$B$2:$B$5"}); a.insert_chart("D2", c)
    c = w.add_chart({"type": "scatter"}); c.add_series({"name": "Reaction", "categories": "=Working!$A$2:$A$5", "values": "=Working!$B$2:$B$5", "y_error_bars": {"type": "custom", "plus_values": "=Working!$C$2:$C$5", "minus_values": "=Working!$D$2:$D$5", "plus_data": [11, 14, 8, 10], "minus_data": [9, 12, 7, 10]}})
    c.set_title({"name": "Reaction time by dose"}); c.set_x_axis({"name": "Caffeine (mg)"}); c.set_y_axis({"name": "Reaction (ms)"}); a.insert_chart("D20", c); w.close()

deck(); word(); book()
