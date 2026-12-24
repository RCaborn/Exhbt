MA1S1 Probability and Statistics. Mini project 2
Candidate 118

# Why do I always wait more than five minutes?

## 1 The question

The bus outside my halls is timetabled "every 10 minutes". If I walk out without looking at the clock, I should land at a random point in a 10 minute gap, so my average wait ought to be 5 minutes. It never feels like 5 minutes. Either I'm unlucky and remember the bad days, or something is wrong with the sum. This project is about which.

## 2 Data

I sat in the window of the launderette opposite and wrote down when each bus arrived on ten weekdays, 6 to 17 October, from about half past seven until half past eleven. I used my phone clock and typed the times up the same evening. There were 232 buses. The first bus of each day has no gap before it, so that gives 222 gaps.

Two entries are a bit doubtful. I wasn't sure of the seconds on bus 88, and bus 141 was out of service and drove past. I kept both in, because leaving out bus 141 would create one long gap that is partly my fault.

## 3 Are the buses every ten minutes?

On average, nearly. The mean gap is 10.36 minutes and the median is 9.93. If I only looked at the mean I'd say the company was doing what it promised.

But the standard deviation is 6.58 minutes, which is big. 47 of the gaps (21%) were under 3 minutes, which is the "two come at once" thing, and 58 (26%) were over 15 minutes. The longest was 26.87. Figure 1 is the histogram, in 2 minute bins. It has a spike at the left hand side, and then a wide hump from about 6 to 18 minutes.

Fig 1: histogram of gaps between buses, n = 222

## 4 Is it a Poisson process?

In lectures we modelled arrivals as a Poisson process, where the gaps follow an exponential distribution. I tested that with mean 10.36 and a chi-squared goodness of fit test.

Gap (min)   Observed   Expected
0 to 5   52   85.0
5 to 10   60   52.5
10 to 15   52   32.4
15 to 20   41   20.0
20 or more   17   32.2

The statistic is 55.1. There are 5 classes and I estimated one parameter, so 3 degrees of freedom, and the 5% critical value is 7.815. The exponential model is rejected easily. There are far too few very short gaps and too many medium ones. This makes sense as buses leave the depot to a timetable, so they are more regular than random, just much less regular than the timetable says.

2

## 5 The waiting time

Now the actual question. Suppose the gaps are g1, g2, ..., gn and I turn up at a uniformly random time. The chance of landing in gap i is proportional to its length, so it's gi divided by the sum of all the gaps. Once I am in it my expected wait is gi/2. Adding up,

E(W) = Σ gi² / (2 Σ gi)

This is the same as (mean/2)(1 + CV²), where CV is the standard deviation (with divisor n) over the mean. So for perfectly even gaps the wait is half the mean, and any variation at all can only make it longer.

Putting the 222 gaps in gives E(W) = 7.26 minutes. If the same buses had been evenly spaced it would have been 5.18. So the unevenness alone adds about 2 minutes, or 40%, to the average wait, without the company running one bus fewer.

The reason is that long gaps are easier to land in. The gaps over 15 minutes are only 26% of the gaps but they cover 47% of the time I was watching. I am nearly as likely as not to arrive in one of those. The gaps under 3 minutes hardly ever get anybody because they are over so quickly.

## 6 Does it depend on the hour?

I split the gaps by the hour the bus arrived in, because I thought school traffic would make the 8 o'clock hour worse. The means for 8, 9, 10 and 11 o'clock are 10.6, 11.0, 10.4 and 10.3 minutes, so there isn't much in it. The 7 o'clock figure is lower (8.1) but there are only 21 gaps in it and it's affected by when I started, so I don't trust it.

## 7 Problems

One stop, one direction, two weeks, mornings only. People also don't turn up at random. Most of them look at the app, and then the formula doesn't apply to them. The gaps within a day aren't independent either, since a late bus picks up more passengers, gets later and is caught up by the one behind, and the chi-squared test assumes that they are independent. I don't think that changes the answer to section 5, because that formula is just adding up lengths.

So I'm not unlucky. A stop with a bus every 10.36 minutes on average has a wait of 7.26 minutes for somebody who just turns up.
