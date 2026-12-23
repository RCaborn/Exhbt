# Did a local minimum wage rise cost young people jobs?

BSc Economics dissertation, extract: data, results and discussion

## 3. Data and method

In the first quarter of 2017, 10 of the 24 areas in the region raised their local minimum wage from £6.50 to £7.20 an hour. The other 14 kept it at 650p. That gives me a comparison group. I have a panel of all 24 areas for 16 quarters, 2015 Q1 to 2018 Q4, so eight quarters before the rise and eight after.

The main outcome is the employment rate of 16 to 24 year olds. Four of the 384 area-quarters are missing because the survey had too few people to publish a figure (shown as ".." in the file), and three figures in the last quarter are provisional and marked p. I used those as they are.

My method is difference in differences. For each area I took the average rate before and the average after, worked out the change, and compared the changes between the two groups. Doing it on area averages gives one number per area, so I'm not pretending that 380 observations from the same 24 places are independent. All areas count equally whatever their size. The file also has an "ALL AREAS" line for each quarter, which I left out of everything.

## 4. Results

### 4.1 Did pay go up?

Yes. Median youth pay in the rise areas went from £7.09 to £7.76 an hour, against £7.26 to £7.56 in the others. In logs the extra rise is 4.8% (95% CI 4.4 to 5.2). So the policy did bite, and if I find nothing on jobs it isn't because nothing happened to wages.

### 4.2 Did youth employment fall?

Table 4: Youth employment rate, %, average of areas

Before
After
Change
Rise areas (10)
54.0
54.8
+0.8
Other areas (14)
55.9
57.2
+1.3
Difference in changes
−0.5

Youth employment went up in both groups. It went up by 0.8 percentage points in the areas with the rise and by 1.3 points in the areas without. The difference in differences is −0.46 percentage points, with a standard error of 0.52 and a 95% confidence interval from −1.53 to 0.61 (p = 0.38). I can't tell that apart from zero.

31

Looking at the areas one by one makes the same point. 7 of the 10 rise areas had higher youth employment afterwards and so did 12 of the 14 others. The biggest increase in the rise group was Ulverley (+3.3 points) and the biggest fall was Garrowdale (−0.4). The two groups overlap almost completely.

Figure 7. Change in youth employment for each of the 24 areas, by group

### 4.3 Were the groups on the same path before?

This matters because the method only works if they would have moved together without the policy. The rise areas started lower: their rate was on average 1.9 points below the others before 2017. That gap is allowed. What isn't allowed is the gap widening already. The pre-2017 trends differ by 0.06 points a quarter (standard error 0.08, p = 0.43), so I found no sign of it, although with 24 areas the test isn't powerful.

Figure 8: Gap between rise and other areas by quarter. The dotted line marks 2017 Q1.

### 4.4 A placebo check

Adults aged 25 to 64 mostly earn well above the minimum so they shouldn't be affected. Their difference in differences is −0.16 points (95% CI −0.42 to 0.09), also not distinguishable from zero.

## 5. Discussion

I expected to find a fall in youth jobs when I started this, since that's what the textbook model says, and I spent a while trying to work out what I'd done wrong. I now think the honest answer is that there's no clear effect in this data.

This is different from saying there was no effect. My interval includes a fall of 1.5 points, which would be a lot of young people, and a rise of 0.6. What I can say is that a fall much bigger than 1.5 points looks unlikely. With only 10 areas treated I couldn't have picked up a small change either way.

It would be easy to mislead someone with these numbers. If you only looked at the rise areas you'd say employment rose by 0.8 points after the policy, so the policy created jobs. If you only quoted −0.5 you'd say it destroyed them. Neither is supported.

I also only have employment rates. Employers could have cut hours or hired fewer people at the start of a job and I wouldn't see it. And two years might be too short.

## 6. Conclusion

The 2017 rise pushed up young people's pay by about 4.8% relative to other areas. I found no clear effect on youth employment: −0.46 percentage points, 95% CI −1.53 to 0.61.
