# A colour-magnitude diagram for an open cluster

## Aim

For the astronomy practical I was given a catalogue query for one open cluster, and I wanted to find its turn-off and from that say roughly how old it is, and how far away.

## Method

The file has 235 stars brighter than V = 17 in a half-degree radius, with V, B-V and a membership probability from proper motion. I kept stars with a probability of 0.7 or more as members, which leaves 181. One star has no B-V and is left out. I found the turn-off by splitting the members into half-magnitude bins in V, taking the median colour in each bin, and finding the bluest bin fainter than V = 11 (to keep a few very blue bright stars, which I think are blue stragglers, from setting it). To get the distance I slid the main-sequence line from the lecture notes up and down until it passed through the members with B-V between 0.6 and 1.0. I used E(B-V) = 0.04 from the catalogue's header page, which I did not check.

## Results

Figure 2 plots the members. The turn-off is at V about 11.2 and B-V about 0.41. The main sequence has to be moved up by 8.3 magnitudes to fit, so the distance is about 463 parsecs. Above the turn-off there is a short subgiant branch, a clump of red giants near B-V 1.0, and 2 stars that sit left of the turn-off, the blue stragglers. The notes' table links a turn-off colour near 0.4 to an age of about two billion years, so I think the cluster is around that. That age is read from the table and not worked out from my data.

## Limits

The membership cut is from proper motion alone, so some field stars remain, and some members will have been removed. The bins hold few stars near the turn-off. The distance relies on the lecture main sequence, which is for a solar-type metal content, and on binaries shifting some stars upward, which would pull the median up.

## Different next time

I would use an isochrone fit, not a table, and plot the field stars too, to see how clean the member cut is.
