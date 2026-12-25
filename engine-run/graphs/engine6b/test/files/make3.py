import random, statistics as st, os
random.seed(7); d=os.path.dirname(os.path.abspath(__file__))
def w(n,s): open(os.path.join(d,n),'w').write(s)
# i: monthly sales, one column a shop
M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
rs=[(m+'-24',round(random.gauss(3200+k*30,150)),round(random.gauss(2900+k*160,150))) for k,m in enumerate(M)]
w('i.csv','Month,Hove shop (£),Lewes shop (£)\n'+''.join(','.join(map(str,r))+'\n' for r in rs))
w('i.md',f"# Which bakery shop should open on Sundays?\n\nBusiness management, year 2 placement.\n\nHove sold £{st.mean([r[1] for r in rs]):,.0f} a month on average and Lewes sold £{st.mean([r[2] for r in rs]):,.0f}. Lewes started the year behind and ended it ahead: it took £{rs[-1][2]:,} in December against £{rs[-1][1]:,} at Hove.\n\nI recommended trying Sundays at Lewes first.\n")
# j: long format, phases, null result
rs=[]
for p in range(1,25):
    b=random.gauss(61,7)
    for ph,sh in (('Baseline',0),('Music',random.gauss(0.6,4))): rs.append((f'P{p:02d}',ph,round(b+sh)))
w('j.csv','Participant,Condition,Words recalled %\n'+''.join(','.join(map(str,r))+'\n' for r in rs)); A=st.mean([r[2] for r in rs if r[1]=='Baseline']);B=st.mean([r[2] for r in rs if r[1]=='Music'])
w('j.md',f"# Does background music help you remember words?\n\nPsychology, year 2. 24 people learned a list in silence and another with music.\n\nPeople recalled {A:.1f}% of words in silence and {B:.1f}% with music. The difference was not significant, so I found no clear effect of music.\n")
# k: categories and money
C=['Rent','Food','Travel','Books','Going out']; rs=[]
for i in range(30):
    for c,mu in zip(C,[480,165,62,24,88]): rs.append((i+1,c,round(max(3,random.gauss(mu,mu*.18)),2)))
w('k.csv','student,category,spend_gbp\n'+''.join(','.join(map(str,r))+'\n' for r in rs)); m={c:st.mean([r[2] for r in rs if r[1]==c]) for c in C}
w('k.md',f"# Where does a student's month of money go?\n\nEconomics, year 1. Thirty students kept a spending diary for a month.\n\nRent took the most, £{m['Rent']:.2f} on average. Food came next at £{m['Food']:.2f}, and going out cost £{m['Going out']:.2f}, more than travel at £{m['Travel']:.2f}.\n")
# l: machine learning scores table
w('l.csv','Model,Accuracy,F1,Train time (s)\nLogistic regression,0.812,0.744,2.1\nRandom forest,0.861,0.803,38.5\nGradient boosting,0.874,0.826,61.0\nSmall neural net,0.868,0.811,240.2\n')
w('l.md',"# Predicting which support tickets are urgent\n\nData science MSc. I trained four models on 18,200 tickets.\n\nGradient boosting did best, with an F1 of 0.826 against 0.744 for logistic regression. The neural net took four times as long to train and did no better.\n")
