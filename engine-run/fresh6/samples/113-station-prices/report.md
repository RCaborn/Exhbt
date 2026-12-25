Chapter 4: Results

This chapter looks at what happened to house prices in Kelderby after trains started running again on 12 December 2021, compared with Aldmoor, a town of about the same size 14 km away that lost its station in the same round of closures and hasn’t got it back. Section 4.1 describes the sample. Section 4.2 checks whether the two towns were moving together beforehand, section 4.3 gives the main estimate, and sections 4.4 and 4.5 look at distance from the station and at the number of sales. The studies in Chapter 2 mostly put the effect of a new station at between 5% and 12% of the price of a home, so that is the range I was expecting.

4.1 The sample

The file has 684 sales between January 2019 and December 2024, 366 of them in Kelderby (all within 1.5 km of the station) and 318 in Aldmoor. In the file, treated is 1 for Kelderby and 0 for Aldmoor, and post is 1 for sales from 12 December 2021 onwards. I could not find a floor area for 33 of the homes, so everything based on price per square metre uses the other 651. Just under half of the homes are terraced (T in the type column, 317 sales), 208 are semi-detached (S), 86 are detached (D) and 73 are flats (F). Only 24 were newly built.

I use price per square metre and not the sale price because the mix of homes changes from year to year. If more large homes happen to sell in one year, the average price goes up even though no single home is worth any more.

Table 4.1 Sales and average prices before and after the opening

Town

Period

Sales

Mean price

Mean price per m²

Kelderby

Before

160

£183,853

£2,094

Kelderby

After

206

£209,655

£2,340

Aldmoor

Before

149

£179,362

£2,038

Aldmoor

After

169

£196,447

£2,277

Note: price per m² is averaged over the sales with a floor area. Percentages in the text are worked out before rounding.

Table 4.1 shows why this matters. Going by the sale price alone you could think the station had worked, because the average went up by 14.0% in Kelderby and only 9.5% in Aldmoor. But the homes that sold in Kelderby after the opening were bigger than the ones that sold before (89.2 m² on average against 86.3 m²), while in Aldmoor they were slightly smaller.

4.2 Before the station opened

Comparing the two towns only means something if they would have carried on moving together without the station. There is no way to test that directly, but the three years beforehand are a guide. Kelderby was the slightly dearer town throughout, by £59 per square metre in 2019, £71 in 2020 and £82 in 2021 (Table 4.2). As that is a small widening, I also ran a regression on just the sales before the opening, with a separate time trend for each town. The extra growth in Kelderby comes out at £13.70 per square metre a year with a standard error of £35.30, which is not significant. I take the two towns to have been on roughly the same path.

Table 4.2 Mean price per square metre by year (£)

Year

Kelderby

Aldmoor

2019

2,024

1,965

2020

2,082

2,011

2021

2,211

2,129

2022

2,340

2,270

2023

2,302

2,234

2024

2,377

2,342

Figure 4.1 Mean price per square metre in Kelderby and Aldmoor, 2019 to 2024. The vertical line marks the opening of the station.

4.3 Did the station raise prices?

The last column of Table 4.1 already has the answer in it. After the opening the average price per square metre in Kelderby was £246 higher than before, a rise of 11.8%. In Aldmoor, which has no station, it was £239 higher, a rise of 11.7%. Table 4.3 sets this out as a regression. Column 1 is the simple comparison, column 2 adds the type of home and whether it was newly built, and column 3 also adds a dummy for each year.

Table 4.3 Regression results. Dependent variable: price per square metre (£)



(1)

(2)

(3)

Kelderby x After

7.5

-11.3

-17.4



(43.0)

(40.0)

(39.4)

Kelderby

55.5

57.2

63.7



(31.9)

(30.0)

(29.2)

After

238.6

248.4

86.8



(32.4)

(30.2)

(95.1)

Type and new build

No

Yes

Yes

Year dummies

No

No

Yes

Sales

651

651

651

R squared

0.18

0.30

0.33

Robust standard errors in brackets.

The coefficient that matters is Kelderby x After. In column 1 it is £7.50 per square metre with a standard error of £43.00, and when I add controls it turns slightly negative. None of the three estimates is anywhere near significant. £7.50 is 0.4% of the average price per square metre in Kelderby before the opening. The 95% confidence interval runs from -£77 to £92, which is about -3.7% to 4.4%.

Figure 4.1 says the same thing more plainly. Both lines climb to 2022, slip back a little in 2023 when mortgage rates were high, and climb again in 2024. If the station had added anything, the Kelderby line should have pulled away from 2022 onwards. It didn’t. The gap was £70 per square metre in 2022, £68 in 2023 and only about £35 in 2024, which if anything is smaller than before the trains came back.

So I find no station premium. Prices in Kelderby went up by almost exactly as much as they did in a town that got nothing. This is not what I expected, and I spent some time looking for a mistake before I believed it (see section 4.6). I can’t rule out a small effect, because a gain of two or three per cent would fit inside the interval. What doesn’t fit is 5% or more, which is where most of the earlier studies start.

4.4 Distance from the station

If buyers were paying for the trains, homes within walking distance should have gained the most. They didn’t. Table 4.4 splits the Kelderby sales into three bands, and prices in the nearest band went up the least. I wouldn’t make much of the order, because there are only 35 sales in that band before the opening and a few unusual homes could change it. Noise and commuters’ cars on the nearest streets may be part of it too. But there is nothing here to suggest a premium that fades with distance, which is the pattern in most of the papers in Chapter 2.

Table 4.4 Kelderby only: mean price per m² by distance from the station

Distance

Sales before

Sales after

Before

After

Change

Up to 500 m

35

56

£2,075

£2,266

9.2%

500 m to 1 km

78

97

£2,120

£2,360

11.3%

1 km to 1.5 km

40

45

£2,058

£2,387

16.0%

4.5 Number of sales

One thing that did move is how many homes changed hands. Kelderby had 160 sales before the opening and 206 after it, a rise of 29%. In Aldmoor the number went from 149 to 169, a rise of 13%. The two periods are nearly the same length (1,076 days before and 1,116 after), so that is not the reason. The busiest year was 2023, with 78 sales in Kelderby. I haven’t tested whether the gap between the towns is more than chance, and I have no data on why people sold. One possibility is that some owners had waited for the trains to come back in the hope of a better price.

4.6 Checks

I tried three things to see whether the main result would move. Funding for the line was confirmed at the start of 2021, so buyers may have paid for the station before it opened. Starting the “after” period on 1 January 2021 gives an estimate of £5.90 (standard error £47.20). Leaving out the 22 new-build homes gives -£6.70 (£42.70). Using the log of price per square metre gives -0.1% (2.0%). All three are close to zero and none is significant.

4.7 Summary

After Kelderby’s station reopened, prices per square metre rose by 11.8% there and by 11.7% in Aldmoor, and the difference between the two is not statistically different from zero. Homes near the station did no better than homes further out. More homes were sold in Kelderby after the opening but I can’t say why. Chapter 5 asks why this result is so different from the literature, and in particular whether the trains came back at the wrong moment, just as a lot of people had stopped travelling to an office every day.
