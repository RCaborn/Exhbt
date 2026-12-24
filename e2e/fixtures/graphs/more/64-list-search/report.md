# Comparing four search algorithms on a sorted list

HND Computing, Data Structures and Algorithms, Assignment 2

## 1. Aim

The aim was to time four ways of finding a number in a sorted list and see which one to use at different list sizes. The lecture notes say that linear search is O(n) and binary search is O(log n), which makes it sound as if linear search is always the wrong choice. I wanted to check if that is true for small lists as well.

## 2. The four methods

* Linear search: start at the front and check every item until you find it.
* Binary search: check the middle, throw away half, repeat.
* Jump search: jump forward in steps of √n, then check one at a time inside the block.
* Interpolation search: guess the position from the value, like opening a phone book near the back for W.

All four were written by me in Python 3 without using the built in functions such as `bisect` or `in`. They all search the same sorted list of evenly spread random whole numbers.

## 3. Test setup

I used eight list sizes, going up four times each step: 16, 64, 256, 1024, 4096, 16384, 65536 and 262144 items. For each method at each size I did eleven runs. One run is 1,000 searches for numbers picked at random from the list, and the time I recorded is the average for one search in microseconds (µs, the column is called time_us in the csv).

The first run of each eleven is marked rep 0. It is a warm-up. It came out well above the median of the runs after it every time, probably because the list wasn't in the processor's cache yet, so I left it out of all the results. That leaves ten runs for each combination, or 320 timed runs from the 352 lines in the file.

I have used the median of the ten and not the mean. A few runs took up to about double the time of the others, probably because my laptop was doing something else in the background, and one bad run moves a mean a lot.

Everything was done on one laptop, plugged in, with the browser closed.

Fig 1: screenshot of the timing loop

## 4. Results

Table 1 - Median time for one search (µs), warm-up left out

List size    Linear     Binary   Jump    Interpolation
16           0.30       0.99     0.85    1.55
64           0.92       1.32     1.15    1.66
256          3.36       1.67     1.70    1.74
1024         13.17      2.07     2.86    1.76
4096         52.19      2.41     5.20    1.84
16384        208.80     2.74     9.64    1.87
65536        844.90     3.08     18.51   1.89
262144       3346.75    3.40     37.44   1.89

4

At 16 items linear search is the fastest of the four, at 0.30 µs against 0.99 µs for binary search. It is still the fastest at 64 items (0.92 µs against 1.15 µs for jump search, which is second). By 256 items it has become the slowest, at 3.36 µs, which is about twice as long as any of the others. So the crossover is somewhere between 64 and 256 items. I can't say exactly where because I didn't test any sizes in between.

After that linear search gets about four times slower each time the list gets four times longer. At 262144 items one search takes 3346.75 µs, which is over 3 ms. Interpolation search does the same job in 1.89 µs, roughly 1,770 times faster.

Between the other three there is not much in it at 256 items, where they are all between 1.67 and 1.74 µs. They separate as the list grows. Binary search goes up slowly from 0.99 to 3.40 µs over the whole range. Interpolation search hardly changes, going from 1.55 to 1.89, and is the fastest from 1024 items upwards. Jump search goes up with the square root and ends at 37.44 µs.

## 5. Discussion

The big O of an algorithm tells you how the time grows but not where it starts. Linear search does very little work per item. Binary search has to work out a middle, compare, and move one of two markers on each step. With a short list that extra work costs more than it saves.

Interpolation search looks like the winner for large lists but my numbers were evenly spread, which is the best case for it. If the values were bunched up (prices, for example) its guesses would be poor. I didn't test this so I wouldn't recommend it in general from these results.

The times are for Python on my laptop. In a compiled language all of them would be faster and the crossover could be at a different size.

## 6. Conclusion

For lists of up to 64 items a simple linear search was the quickest and there is no reason to use anything more complicated. From 256 items it was the slowest and the gap gets worse from then on. In my own programs I'll use binary search for anything over about a hundred items, since it was never far behind and doesn't depend on how the values are spread.
