import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
f,a=plt.subplots(); a.scatter([1,2,3],[4,5,7],label='s'); a.plot([1,2,3],[4,5,6],marker='s'); a.bar([1,2],[1,2]); a.set_ylabel('rot'); f.savefig('log/probe.pdf')
