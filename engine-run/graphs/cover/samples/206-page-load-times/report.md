# Does caching make our timetable page faster?

My group built a timetable app for our software engineering module. The page was slow, so I added a cache in front of the database and measured whether it helped.

I wrote a script that loaded the page 480 times on the same laptop and network, half with the cache off and half with it on, in random order so a slow patch on the wifi couldn't fall on one side. One run timed out and has no time.

With the cache off, the middle load time was 1,206 ms. With it on, it was 426.5 ms. That is a big drop, but the picture in Figure 3 is odder than that. The times with the cache on come in two lumps. Most loads are quick, then there is a second small group up past a second. 29 of the 240 cached loads took longer than 1,000 ms.

Those are the misses. When the timetable isn't in the cache yet, the app looks there first, finds nothing, and then goes to the database anyway, so the user waits for both. The middle time for those slow loads was 1,307 ms, which is worse than having no cache at all.

An average on its own would have hidden this. If I had another week I would fill the cache overnight, before the first lecture, and run the same test again.
