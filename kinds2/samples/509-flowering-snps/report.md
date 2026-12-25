# Looking for markers linked to flowering time

The aim was to find places in the Arabidopsis genome where the allele a line carries goes with later flowering. We were given genotypes and days to flowering for 176 inbred lines, grown together in one growth room. I tested each marker on its own with a linear model (days to flowering against allele), which I ran in Python.

There were 6,000 markers across the five chromosomes. I left out 1 with a minor allele frequency under 0.05, leaving 5,999 tests. With that many tests some will look significant by luck, so I used a Bonferroni threshold of 0.05 divided by 5,999, which is 8.3 x 10^-6.

Figure 1 shows the result for every marker by its position. 20 markers pass the threshold: 13 on chromosome 5, the strongest being m04797 at 3.21 Mb (p = 6.7 x 10^-14, effect +14.0 days); 7 on chromosome 4, the strongest being m03711 at 0.47 Mb (p = 5.6 x 10^-8, effect +9.5 days). The hits sit close together, which I take to be linkage: neighbouring markers are inherited together, so one causal change can light up several of them. It does not mean there are 20 separate causes.

The best marker outside these chromosomes was m01342 on chromosome 1 at 27.12 Mb (p = 5.9 x 10^-4). This does not pass, so I am not claiming it, although it might be a real small effect that 176 lines are too few to pick up.

The biggest limit is that I did not correct for how related the lines are. Lines from the same region share many alleles and may also flower at similar times for other reasons, which can give false hits. The marker spacing is also wide in places, so the strongest marker is probably near the causal change and is unlikely to be the change itself.

If I did it again I would use a mixed model with a kinship matrix and compare which hits survive.
