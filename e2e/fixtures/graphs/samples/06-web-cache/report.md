# Adding a cache to a slow web service

COMP3 systems project write up

## The problem

Our group project is a stock lookup service for a made-up shop. Most pages were quick but the department report page (`/report`) took over a second every time, because it adds up every sale in the department from scratch. I added a Redis cache in front of it and wanted to know what difference it made to people using the site.

## What I did

I recorded 2,500 requests and replayed the same list twice against the same machine: once with the cache off and once with it on. That's 5,000 rows in `requests.csv`. The mix is 35% search, 37% item and 18% basket pages, roughly, and 256 of the 2,500 are reports. Only `/report` is cached. There are 12 departments, so 12 different reports, each kept for an hour. The cache was empty when the second run started.

For timings I mostly used percentiles. The 95th percentile (p95) is the time that 95% of requests beat, so it tells you how bad the slowest 5% get.

14 rows have no usable time. 9 of them are 504 timeouts (4 with the cache off, 5 with it on) and 5 are blank, I think where the logger dropped the line. I left all 14 out, so there are 2,493 timed requests in each run. A few of the slow ones were logged as "1.24s" style and I converted those to ms.

## Results

Listing 3: output from the notebook

run        p50    p90     p95     p99
no_cache   48.6   815.4   1207.2  1652.8
cache      48.7   219.0   295.8   372.1

The p95 dropped from 1,207 ms to 296 ms. That's four times faster (4.1x). The median didn't change: 48.6 ms before and 48.7 ms after. So the typical person clicking around the site gets nothing out of my cache, and the people who open a report get a lot.

Fig. 5 Response time by percentile, both runs, log scale

- 7 -

Looking only at reports, the median went from 1.20 s to 0.295 s. A hit still takes nearly 300 ms because the server has to turn the cached rows into a page. The other pages were the same in both runs (search 58.8 and 57.9 ms, item 38.0 and 38.5, basket 45.9 and 45.8), which is what should happen since they don't touch the cache.

Before the cache 214 requests took longer than a second. After it, 11 did. All 11 of those were misses.

## Why I'm not quoting the average

My first version of this said "the cache cut response times by 54%" because the mean went from 173.1 ms to 79.4 ms. That's true as arithmetic but it describes nobody. Not one request in either run took between 150 and 200 ms. About nine in ten were already done in under 130 ms and stayed the same, and one in ten was taking over half a second and got much quicker. The mean mixes the two groups together. If I'd put 54% on a poster people would think every page loads in half the time.

## Hits and misses

Of the 256 report requests with the cache on, 244 were hits and 12 were misses, a hit rate of 95%. The 12 misses are just the first time each department was asked for, and they were still slow, with a median of 1.31 s and the slowest at 1.65 s. All of them happened in the first two minutes. So the cache doesn't fix the worst case. The first person to open a report after it expires still waits. I could warm the cache when the server starts but I haven't done it.

## Limits

- It's one run each way, about 17 minutes each. I didn't repeat it so I can't put an error on the 4.1.
- 12 departments is tiny. With thousands of different reports the hit rate would be much lower.
- Nothing was written to the database during the test so I never checked whether people get old numbers. With an hour's expiry they could.
- The cache did nothing for timeouts. 4 against 5 out of 2,500 is just noise.

## Conclusion

The cache made the slowest requests about four times faster at p95, 1,207 ms down to 296 ms, and left the typical request where it was at about 49 ms. The gain is all in one page. I'd keep the cache, and next I would warm it at start up so the first person doesn't get the slow one.
