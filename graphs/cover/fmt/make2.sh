cd /tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/fmt; mkdir -p word pdfs flat2
for n in $(ls mdt); do mkdir -p word/$n pdfs/$n; find md/$n -maxdepth 1 -type f ! -name report.md -exec cp -n {} word/$n/ \; ; find md/$n -maxdepth 1 -type f ! -name report.md -exec cp -n {} pdfs/$n/ \; ; pandoc -f gfm mdt/$n/report.md --reference-doc=grid.docx -o word/$n/report.docx; cp word/$n/report.docx flat2/$n.docx; done
nice -n 10 soffice --headless --convert-to pdf --outdir flat2 flat2/*.docx >/dev/null 2>&1
for f in flat2/*.pdf; do n=$(basename $f .pdf); mv $f pdfs/$n/report.pdf; done; rm -f flat2/*.docx; ls pdfs/*/report.pdf | wc -l
