import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
r=np.random.default_rng(3)
for n in (5000,10000,19000):
    for k in ('o','s'):
        f,a=plt.subplots(); a.scatter(r.normal(size=n),r.normal(size=n),s=4,marker=k); f.savefig(f'tests/time/dots-{n}-{k}.pdf')
