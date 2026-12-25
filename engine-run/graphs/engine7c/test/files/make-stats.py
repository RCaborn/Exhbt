"""SPSS, Stata and R files, by pyreadstat and pyreadr (R's own are made by make-r.R)."""
import os, datetime as dt, random
import numpy as np, pandas as pd, pyreadstat
random.seed(7); d = os.path.dirname(os.path.abspath(__file__)); at = lambda n: os.path.join(d, n)
LIKERT = {1: "Strongly disagree", 2: "Disagree", 3: "Neither", 4: "Agree", 5: "Strongly agree"}
n = 60
f = pd.DataFrame({
    "ID": range(1, n + 1),
    "Year_of_study": [i % 3 + 1 for i in range(n)],
    "Q7_1": [[4, 5, 3, 4, 2][i % 5] for i in range(n)],
    "Q7_2_confidence_talking": [[2, 1, 3, 4, 5, 99][i % 6] for i in range(n)],
    "Hours": [round(random.gauss(12, 3), 1) if i % 11 else np.nan for i in range(n)],
    "Enjoy7": [i % 7 + 1 for i in range(n)],
    "Started": [dt.date(2024, 9, 1) + dt.timedelta(days=i) for i in range(n)],
    "Town": [["Leeds", "Hull", "Bradford-on-Avon"][i % 3] for i in range(n)],
    "Comment": ["é" + "long words " * 40 if i == 1 else "" for i in range(n)]})
labels = {"Year_of_study": "Year of study", "Q7_1": "How far do you agree with each of these about your placement? - I feel ready for placement", "Q7_2_confidence_talking": "How far do you agree with each of these about your placement? - I feel confident talking to patients", "Hours": "Study time (hours)", "Enjoy7": "Enjoyment", "Town": "Home town"}
values = {"Year_of_study": {1: "First", 2: "Second", 3: "Third"}, "Q7_1": LIKERT, "Q7_2_confidence_talking": {**LIKERT, 99: "Prefer not to say"}, "Enjoy7": {1: "Not at all", 7: "Very much"}}
for name, k in (("survey.sav", {}), ("survey-packed.sav", {"row_compress": True}), ("survey.zsav", {"compress": True})):
    pyreadstat.write_sav(f, at(name), column_labels=labels, variable_value_labels=values, missing_ranges={"Q7_2_confidence_talking": [99]}, file_label="A survey", **k)
g = f.drop(columns=["Comment"]).rename(columns={"Year_of_study": "year", "Q7_1": "q7_1", "Q7_2_confidence_talking": "q7_2"}); m = lambda q: {{"Year_of_study": "year", "Q7_1": "q7_1", "Q7_2_confidence_talking": "q7_2"}.get(a, a): b for a, b in q.items()}
for v in (10, 12, 13, 14, 15):
    pyreadstat.write_dta(g, at(f"survey-stata{v}.dta"), version=v, column_labels={a: b.replace("How far do you agree with each of these about your placement? - ", "") for a, b in m(labels).items()}, variable_value_labels=m(values))
s = pd.DataFrame({"plot": [1, 2, 3], "month": pd.to_datetime(["2024-01-01", "2024-02-01", "2024-03-01"]), "height": np.array([1.25, 2.5, np.nan], dtype="float32"), "note": ["dry", "wet " * 700, "naïve"]})
s.to_stata(at("plots-117.dta"), version=117, convert_strl=["note"], convert_dates={"month": "tm"}, write_index=False)
s.to_stata(at("plots-118.dta"), version=118, convert_strl=["note"], convert_dates={"month": "tq"}, write_index=False)
s.to_stata(at("plots-119.dta"), version=119, convert_strl=["note"], convert_dates={"month": "td"}, write_index=False, byteorder="big")
s.drop(columns=["note"]).to_stata(at("plots-114.dta"), version=114, convert_dates={"month": "tw"}, write_index=False, byteorder="big")
