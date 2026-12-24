"""MATLAB files by scipy, .xls by xlwt, .ods by odfpy, both again by LibreOffice, and JSON by pandas."""
import os, json, subprocess, shutil, tempfile, datetime as dt
import numpy as np, pandas as pd, scipy.io as sio, xlwt, openpyxl
from odf.opendocument import OpenDocumentSpreadsheet
from odf.table import Table, TableRow, TableCell, CoveredTableCell
from odf.text import P
from odf.office import Annotation
d = os.path.dirname(os.path.abspath(__file__)); at = lambda n: os.path.join(d, n)

t = np.linspace(0, 10, 21); v = np.round(5 * np.exp(-t / 3), 4)
words = lambda *w: np.array(w, dtype=object)
for name, k in (("decay.mat", {}), ("decay-packed.mat", {"do_compression": True})):
    sio.savemat(at(name), {"time_s": t, "voltage_V": v.reshape(-1, 1), "gain": 3.2, "note": "RC circuit", "on": np.array([i % 2 == 0 for i in range(21)])}, **k)
runs = {"subject": np.arange(1, 7), "group": words("Control", "Control", "Control", "Caffeine", "Caffeine", "Caffeine"), "reaction_ms": np.array([412.5, 398, 405, 371, 366, np.nan]), "rig": "B2"}
trials = np.array([(1, "left", 0.42), (2, "right", 0.51), (3, "left", 0.39)], dtype=[("trial", "O"), ("side", "O"), ("rt", "O")])
sio.savemat(at("structs.mat"), {"results": runs, "trials": trials, "imported": {"data": np.array([[1, 20.5], [2, 21.25], [3, 23]]), "colheaders": words("Day", "Temp (C)")}, "grid": np.arange(12, dtype="int16").reshape(4, 3), "names": words("Low", "Mid", "High")})
open(at("new.mat"), "wb").write(b"MATLAB 7.3 MAT-file, Platform: PCWIN64, Created on: Mon Mar 04 10:00:00 2024 HDF5 schema 1.00 .".ljust(124) + b"\x00\x02IM" + bytes(384) + b"\x89HDF\r\n\x1a\n" + bytes(64))

w = xlwt.Workbook(); s = w.add_sheet("Rainfall"); s2 = w.add_sheet("Notes & sums"); s3 = w.add_sheet("Hidden"); s3.visibility = 1; s3.write(0, 0, "x")
date = xlwt.easyxf(num_format_str="DD/MM/YYYY"); pc = xlwt.easyxf(num_format_str="0%")
s.write_merge(0, 1, 0, 0, "Month"); s.write_merge(0, 0, 1, 2, "Rain (mm)"); s.write(1, 1, "Mill Lane"); s.write(1, 2, "Weir"); s.write_merge(0, 1, 3, 3, "Days wet"); s.write_merge(0, 1, 4, 4, "Checked")
for i in range(12): s.write(i + 2, 0, dt.date(2024, i + 1, 1), date); s.write(i + 2, 1, 40 + i * 3.5); s.write(i + 2, 2, 38 + i); s.write(i + 2, 3, (i + 3) / 31, pc); s.write(i + 2, 4, bool(i % 2))
s2.write(0, 0, "Name"); s2.write(0, 1, "Score")
for i in range(200): s2.write(i + 1, 0, f"Pupil {i:03d} \u2014 {'caf\u00e9' if i % 2 else 'plain'} group with a long name"); s2.write(i + 1, 1, i / 4)
w.save(at("rain.xls"))

o = OpenDocumentSpreadsheet(); T = Table(name="Bakes")
def cell(v, **k):
    kind = "float" if isinstance(v, (int, float)) else "string"; c = TableCell(valuetype=kind, **({"value": v} if kind == "float" else {}), **k); c.addElement(P(text=str(v))); return c
r = TableRow(); r.addElement(cell("Loaf")); r.addElement(cell("Rise (cm)", numbercolumnsspanned=2)); r.addElement(CoveredTableCell()); r.addElement(cell("Oven (C)")); T.addElement(r)
r = TableRow(); r.addElement(TableCell()); r.addElement(cell("One hour")); r.addElement(cell("Two hours")); T.addElement(r)
for n, a, b in (("White", 4.5, 7.25), ("Rye", 3, 3), ("Spelt", 3.75, 6)):
    r = TableRow(); r.addElement(cell(n))
    if a == b: r.addElement(cell(a, numbercolumnsrepeated=2))
    else:
        c = cell(a); q = Annotation(); q.addElement(P(text="measured twice")); c.addElement(q); r.addElement(c); r.addElement(cell(b))
    r.addElement(cell(220)); T.addElement(r)
r = TableRow(numberrowsrepeated=1048571); r.addElement(TableCell(numbercolumnsrepeated=16384)); T.addElement(r); o.spreadsheet.addElement(T); o.save(at("bakes.ods"))

b = openpyxl.Workbook(); h = b.active; h.title = "Runs"; h.append(["Date", "Distance (km)", "Time", "Share", "Pace x2", "Felt"])
for i in range(5): h.append([dt.date(2024, 3, 4 + i), 5 + i / 2, dt.time(0, 25 + i, 30), 0.8 + i / 50, f"=B{i + 2}*2", ["good", "tired", "good", "fine", "good"][i]]); h.cell(i + 2, 4).number_format = "0%"
with tempfile.TemporaryDirectory() as q:
    b.save(f"{q}/runs.xlsx")
    for kind, to in (("ods", "runs.ods"), ("xls:MS Excel 97", "runs.xls")):
        subprocess.run(["soffice", f"-env:UserInstallation=file://{q}/lo", "--headless", "--convert-to", kind, "--outdir", f"{q}/out", f"{q}/runs.xlsx"], check=True, capture_output=True); shutil.copy(f"{q}/out/{to}", at(to))

f = pd.DataFrame({"week": range(1, 7), "height_cm": [2.1, 3.4, 5.2, 7.7, 9.0, None], "bed": ["A", "B", "A", "B", "A", "B"]})
for how in ("columns", "records", "split", "index"): f.to_json(at(f"plants-{how}.json"), orient=how)
json.dump({"title": "Plants", "week": [1, 2, 3, 4], "height": [2.1, 3.4, 5.2, 7.7]}, open(at("plants-lists.json"), "w"))
sq = lambda x, y, k: [[[x, y], [x + k, y], [x + k, y + k], [x, y + k], [x, y]]]
json.dump({"type": "FeatureCollection", "features": [{"type": "Feature", "properties": {"name": "Pond", "ph": 6.8}, "geometry": {"type": "Point", "coordinates": [-1.5491, 53.8008, 40]}}, {"type": "Feature", "properties": {"name": "Wood", "ph": 5.5}, "geometry": {"type": "Polygon", "coordinates": sq(-1.6, 53.8, 0.02)}}, {"type": "Feature", "properties": {"name": "Moor", "ph": 4.9}, "geometry": {"type": "MultiPolygon", "coordinates": [sq(0, 0, 0.001), sq(-1.8, 53.9, 0.1)]}}, {"type": "Feature", "properties": {"name": "Lost", "ph": None}, "geometry": None}]}, open(at("sites.geojson"), "w"))
