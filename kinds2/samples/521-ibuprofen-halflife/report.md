# How long does ibuprofen last in the blood?

I wanted to work out the half-life of ibuprofen from blood samples taken after one dose, and see how much it varies between people. The textbook says about two hours.

Six volunteers (V1 to V6) took one 400 mg tablet after fasting, and a nurse took blood from a cannula at 12 times between 0 and 12 hours. The lab gave back plasma concentrations in mg/L, in the spreadsheet. 8 results came back below the assay limit of 0.5 mg/L ("<LOQ") and one tube (V3, 1.5 h) broke in the centrifuge, so that cell is empty.

For each volunteer I took the highest concentration and the time it came. For the half-life I fitted a straight line to the natural log of concentration against time, using the last four measurable points, and divided 0.693 by the slope. I got the area under the curve from 0 to 12 h by the trapezium rule, counting <LOQ as zero.

| Volunteer | Peak (mg/L) | Time of peak (h) | Half-life (h) | AUC 0-12 h (mg h/L) |
|---|---|---|---|---|
| V1 | 39.7 | 1 | 2.2 | 175 |
| V2 | 20.9 | 1 | 1.6 | 72 |
| V3 | 29.3 | 1 | 2.4 | 122 |
| V4 | 33.9 | 1 | 2.1 | 119 |
| V5 | 42.8 | 1 | 1.8 | 170 |
| V6 | 23.2 | 1.5 | 2.2 | 108 |

The mean half-life is 2.1 h (SD 0.3, range 1.6 to 2.4), close to the textbook figure. Peaks are 31.6 mg/L on average, reached between 1 and 1.5 h. The area under the curve varies more than the half-life (72 to 175 mg h/L), and I think that is down to differences in how much of the tablet is absorbed and how big each person is. Figure 5 shows all six curves.

The limits are that six people is small, that I only have four points on the falling part of each curve, and that treating <LOQ as zero makes the AUC slightly low. The half-life for a person whose last points were noisy could easily be out by half an hour. With V3's missing sample, the peak could be higher than I have.

I would add samples between 4 and 8 hours, where most of the half-life comes from, and ask for each volunteer's weight.
