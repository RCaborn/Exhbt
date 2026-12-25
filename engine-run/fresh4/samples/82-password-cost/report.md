CMP7021 Applied Security
Picking a bcrypt cost for a small login server

MSc Cyber Security, coursework 2

Abstract

Password hashes are meant to be slow to work out, and bcrypt has a setting called the cost that
decides how slow. I timed bcrypt at seven costs, 8 to 14, on two machines that a small charity
could run its member log-in on: a single-board computer it already owns and a cheap rented
server. The brief gives hashing a limit of 250 ms per log-in. Each step up in cost doubled the
time on both machines. The rented server stayed inside the limit as far as cost 11 (median 167
ms) and broke it at cost 12 (335 ms). The single-board computer only got as far as cost 9, which
is lower than the usual minimum of 10, so I recommend the rented server at cost 11.

1 Introduction

A site that handles passwords properly keeps a hash of each one and throws the password away.
Whoever steals the database then has to guess passwords, hash each guess and look for a match.
With a fast hash that costs them next to nothing. bcrypt was designed to be slow, and its cost
is a power of two, so cost 11 does twice the work of cost 10 and cost 12 does twice the work
again.

The trouble is that real members wait for the same hash every time they log in. The charity in
the brief has volunteers signing up for shifts on their phones, often in the same few minutes
after the rota goes out, and a slow log-in page would put them off. So the question is a
practical one: on each machine, how high can the cost go before hashing takes more than a
quarter of a second?

2 Method

The small board has four cores and 4 GB of memory. The rented server is an old physical machine
with two cores. In my log, box 1 is the small board and box 2 is the rented server, wf is the
cost (the bcrypt library calls it the work factor), t_ms is the time for one hash in
milliseconds and cpu_c is the processor temperature, with a few gaps where the sensor didn't
answer.

On each machine I hashed the same 14-character password 30 times at every cost, which makes 420
runs. I shuffled the order so that a background job, or a machine warming up, couldn't land on
one cost only. The script gave up on any hash that went past 5 seconds and logged it as
"timeout". That happened 3 times, always at cost 14 on the small board. Background jobs do slow
some runs down, so I report the median and not the mean.
Page 1 of 3
CMP7021 Applied Security
3 Results

Table 1 has the medians. The timeouts are left out of them.

Table 1. Median time for one hash (30 runs at each cost)
Cost   Small board (ms)   Rented server (ms)   Board / server
8      71                 22                   3.2
9      140                43                   3.3
10     279                85                   3.3
11     559                167                  3.3
12     1,106              335                  3.3
13     2,228              675                  3.3
14     4,471              1,349                3.3

Doubling held all the way up. The smallest step between one cost and the next was 1.95 times and
the largest was 2.02 times, so the two machines draw the same curve, with the board about 3.3
times slower throughout.

The 250 ms limit falls between cost 9 and cost 10 for the small board (140 ms, then 279 ms) and
between cost 11 and cost 12 for the rented server (167 ms, then 335 ms). At cost 11 the server
kept 29 of its 30 runs inside the limit and the one that missed took 284 ms. By cost 14 the
small board needed about four and a half seconds for a single log-in.

Figure 1. Median hash time by cost for both machines. The dashed line is the 250 ms limit.

4 Discussion

At cost 10 the small board is only 29 ms over the limit, and I doubt any volunteer would notice.
I'd still rule it out. It would start its life over budget at the lowest setting anyone
recommends, with no room to raise the cost later, and being able to raise it is the reason for
choosing bcrypt in the first place.

To see what the cost buys, I worked out how long the rented server itself would need to try a
list of the 10,000 most common passwords against one account. At cost 8 it would be done in
under 4 minutes. At cost 11 it would take about 28. An attacker with proper hardware would be
far quicker than either, so these figures show the ratio and say nothing about how safe a real
account is.

I only ever ran one hash at a time. With two cores, a third person logging in at the same moment
would have to wait, and I didn't measure that. I also used one password throughout, though the
time shouldn't depend on it.
Page 2 of 3
CMP7021 Applied Security
5 Conclusion

Cost 11 on the rented server is the highest setting that fits the brief, and it leaves about 83
ms in hand. The small board shouldn't handle log-ins at all. The cost should sit in a settings
file where it can be raised, and the charity should run this test again whenever the server
changes.
Page 3 of 3
