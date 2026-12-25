import sys
for W in sys.argv[1:]:
    p=W+'/components/graphs/drawn.ts'; s=open(p,encoding='utf-8').read()
    a='''    const title = part(/(?<=<h3 class="gx-title"[^>]*>)[\\s\\S]*?(?=<\\/h3>)/);
'''
    assert s.count(a)==1
    s=s.replace(a,'''    // The title says where it may break with markup of its own, which a label can't hold.
    const title = part(/(?<=<h3 class="gx-title"[^>]*>)[\\s\\S]*?(?=<\\/h3>)/), name = title.replace(/<[^>]*>/g, "");
''')
    b='aria-label="${title}"'
    assert s.count(b)==1
    s=s.replace(b,'aria-label="${name}"')
    open(p,'w',encoding='utf-8').write(s)
