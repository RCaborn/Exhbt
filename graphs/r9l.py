import re
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
s=rd('draw/figure.ts')
a=s.index('/** Words in view: anything with a letter'); b=s.index('const allWords = (html: string) =>'); c=s.index('\n',b)
body=s[b+len('const allWords = (html: string) =>'):c]
s=s[:a]+'''/** Words in view: anything with a letter in it, but not a code such as R7, which is read as a number is. The numbers on a scale are left out, and so is the unit that ends a number, "335 ms": it is read as one thing. */
export const countWords = (html: string) =>'''+body+'''
/** The same without the names of a short list's rows, which stay however full the page is: what PLOT_LIMITS.seenWords holds. */
export const besideNames = (html: string) => countWords(html.replace(/<text class="[^"]*gx-nm[^"]*"[^>]*>[^<]*<\\/text>/g, " "));'''+s[c:]
s=s.replace('allWords(','countWords('); wr('draw/figure.ts',s)
print(re.findall(r'export const (?:countWords|besideNames).{0,120}',s))
