CIVE2051 Design, Build and Test

Individual report: the damper

Group 4

1 Summary

Group 4 had ten weeks to design and build a 1.2 m model tower that could stand up to the department’s shake table. There were five of us and I was responsible for the damper, which is a steel block that slides on a rail at the top floor between two springs. With no damper the top of the tower swayed 38.5 mm when the table was run at the tower’s own frequency. With a 180 g block fitted it swayed 13.4 mm, which is inside the 15 mm limit in the brief, and heavier blocks made hardly any more difference. We fitted it and the tower passed on test day.

2 What the group built

The brief asked for a five-storey tower, 1.2 m tall, weighing no more than 6.25 kg in total and costing no more than £60. The top floor was not allowed to sway more than 15 mm either side of the middle when the table was run at the tower’s worst frequency.

Hana designed the columns and floors and worked out the stiffness. Marek did the base plate and all the bolted joints. Josh looked after the sensors and the logging script. Ellie kept the drawings up to date and ran the budget, which finished at £52.80. The damper was mine, from choosing the rail to the testing in section 5.

The frame came out at 6.0 kg on the lab scales. Hana’s calculation put its natural frequency at 2.2 Hz, and when we tapped it and looked at the accelerometer trace it was 2.1 Hz, so I worked to 2.1 Hz.

3 How the damper works

A tuned mass damper is a small weight on springs, set so that it wants to swing at the same frequency as the building. When the building moves one way the weight lags behind and pulls it back, and some of the energy gets lost as friction in the rail. Ours is a stack of 60 g steel plates bolted together on a linear rail out of an old printer, with a spring on each side.

There were two things I had to find out: how heavy the block should be, and how much it matters if the tuning is slightly off. The block counts towards the 6.25 kg, so I was looking for the lightest one that did the job.

4 Method

The tower was bolted to the shake table, which moved 1.5 mm each way at 2.1 Hz for 20 seconds. Josh’s laser sensor measured how far the top floor moved from its middle position and I took the largest reading from each run. I did three runs with each block, letting the tower come to rest in between. When the table stopped I also timed how long the top floor took to settle to less than 1 mm.

Changing the mass changes the damper’s frequency, so each block needed its own pair of springs to keep it at 2.1 Hz. I cut them all from one long spring (the shorter the piece, the stiffer it is). For the 180 g block each spring had to be about 15.7 N/m. I checked the frequency by plucking the block and counting 20 swings on a slow motion video.

For the tuning test I kept the 180 g block and swapped the springs so that the damper was too slow or too fast on purpose.

Figure 1 The damper on its rail, with the top floor lifted off

5 Results

5.1 How heavy should the block be?

Table 1 Largest sway at the top floor with each block

Block (g) Share of tower (%) Run 1 (mm) Run 2 (mm) Run 3 (mm) Mean (mm) Settling time (s) 0 0 37.8 39.3 38.3 38.5 21.8 60 1 25.4 24.8 26.5 25.6 13.5 120 2 17.1 17.6 17.4 17.4 8.9 180 3 13.8 13.1 12.6 13.2 6.5 240 4 12.5 12.3 12.3 12.4 5.7 300 5 12.9 12.4 13.2 12.8 5.7 360 6 13.2 13.9 14.2 13.8 6.7

The first plate did the most. A 60 g block is only 1% of the weight of the tower and it brought the sway down from 38.5 mm to 25.6 mm. With three plates (180 g) it was 13.2 mm, about a third of what it was with no damper and the first result under the 15 mm limit. After that the curve goes flat. The 240 g block was only 0.8 mm better, and by 360 g the sway was going back up. I think that is friction, because the heavier blocks didn’t slide as freely and you could hear them sticking on the rail.

Figure 2 Mean sway against block mass. The dashed line is the 15 mm limit

Settling time went the same way, from 21.8 s with no damper to 6.5 s with the 180 g block.

5.2 What happens if the tuning is off?

Table 2 Sway with the 180 g block at different damper frequencies

Damper frequency (Hz) Mean sway (mm) 1.7 29.3 1.9 19.7 2.1 13.2 2.3 16.9 2.5 27.1

Getting the tuning wrong undoes most of the good work. With the damper 0.4 Hz too slow the sway was 29.3 mm, and with it 0.4 Hz too fast it was 27.1 mm. Even 0.2 Hz out in either direction put the tower over the 15 mm limit.

6 What we fitted

We went with 180 g. The 240 g block gave the lowest sway (12.4 mm) but it would have taken the tower to 6.24 kg, 10 g under the weight limit, and Marek still had the sensor bracket to add. The two heaviest blocks would have been over the limit anyway. I only tested those to see where the curve went.

On test day, 14 March, the tower swayed 14.2 mm at the top and passed. That is 1.0 mm more than the average in my tests. The floors had sandbags on them by then, which lowers the tower’s frequency a bit, so I think the damper was slightly out of tune. We came second out of nine groups, although a lot of that was Ellie’s costs.

7 What I would do differently

My runs vary more than I’d like. With the 180 g block the first run was 13.8 mm and the third was 12.6 mm, and that 1.2 mm spread is bigger than the gap between 180 g and 240 g, so I can’t really say the 240 g block is better. What I can say is that everything from 180 g up came in under the limit.

I should have tuned the damper with the sandbags on. I also lost nearly two weeks waiting for the frame to be finished before I could test anything, and a dummy floor on a spring would have let me start earlier. The printer rail was free but it was never really smooth. We had £7.20 left over and I’d spend some of it on a better one.

Use of AI: I used an AI tool to check my spelling. The readings, tables and calculations are my own.
