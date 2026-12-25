# How much of the yeast stress response is shared between ethanol, salt and peroxide?

I used a set of RNA-seq results for yeast exposed to three stresses, each compared with untreated cells (three replicates per group). The file has a log2 fold change and an adjusted p value for 5800 genes under each stress. I called a gene changed if the adjusted p was below 0.05 and the fold change was at least two in either direction (|log2FC| of 1 or more).

By this rule 609 genes changed with ethanol (310 up), 420 with salt (202 up) and 512 with peroxide (252 up). Altogether 1124 different genes changed under at least one stress. Figure 1 shows how these overlap.

142 genes changed under all three stresses, and 139 of those moved in the same direction every time. A further 37 were shared by ethanol and salt only, 58 by ethanol and peroxide only, and 38 by salt and peroxide only. Most changed genes were specific to one stress: 372 for ethanol, 203 for salt and 274 for peroxide.

So there does seem to be a common core response, but it is a small part of the whole, about 13% of all the changed genes.

The limits are that the cut-offs are arbitrary, and a gene just under the line in one stress gets counted as not shared. Salt has no result for 37 genes (marked NA), probably filtered out for low counts. I also only looked at one time point for each stress, and the three may not be at the same stage of their response.

I would do it differently by also comparing the fold changes directly between pairs of stresses, so that the answer does not depend so much on where the threshold is, and then run a GO enrichment on the shared set.
