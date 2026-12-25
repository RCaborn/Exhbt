# make.sh: the opened projects as students really send them: the report as a Word file, and as the PDF that Word would save; the data files stay as they are.
N=/tmp/claude-0/s/707838359436/scratchpad/night; C=$N/graphs/cover; cd $C/fmt
for from in $N/fresh/samples $N/fresh2/samples $N/fresh3/samples $N/fresh4/samples $N/fresh5/samples $N/fresh6/samples $N/fresh8/samples $C/samples; do
  for d in $from/*/; do n=$(basename $d); [ -f $d/report.md ] || continue
    for k in md docx pdf; do mkdir -p $k/$n; find $d -maxdepth 1 -type f ! -name truth.json ! -name report.md ! -name 'report.pdf' ! -name 'report.docx' -exec cp -n {} $k/$n/ \; ; done
    cp -n $d/report.md md/$n/
    [ -f docx/$n/report.docx ] || pandoc -f gfm $d/report.md -o docx/$n/report.docx
  done
done
ls docx | wc -l
# one LibreOffice run a folder of names, so nothing overwrites anything
mkdir -p flat; for n in $(ls docx); do [ -f pdf/$n/report.pdf ] || cp docx/$n/report.docx flat/$n.docx; done
ls flat/*.docx >/dev/null 2>&1 && nice -n 10 soffice --headless --convert-to pdf --outdir flat flat/*.docx >/dev/null 2>&1
for f in flat/*.pdf; do n=$(basename $f .pdf); mv $f pdf/$n/report.pdf; done; rm -f flat/*.docx
ls pdf/*/report.pdf | wc -l
