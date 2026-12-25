# 4.3 Testing the computer player

## What I needed to find out

My Four in a Row game has a computer player that uses minimax with alpha-beta pruning. The depth is how many moves ahead it looks. It's only one number in my code but it makes a big difference to how the game feels to play. I agreed two success criteria about it with my end user, who is my cousin Tia. She is 11 and plays on my old laptop:

- 6: the computer takes less than 2 seconds a move on average
- 7: the computer is hard to beat

These pull against each other because looking further ahead takes longer. So this test was to find out which depth to use.

## How I tested it

I could not play hundreds of games myself, so I wrote a second bot for the computer to play against. The bot looks 3 moves ahead and one time in ten it plays a random column, so that every game is not the same. For each depth from 1 to 7 the computer played the bot 50 times, swapping who went first, and the program added up the time it spent thinking. That is 350 games altogether. I left it running overnight for the bigger depths. Everything ran on the same laptop with nothing else open. I typed the totals from the console into depth testing.csv.

## Results

The time went up faster than I thought it would. Up to depth 4 you can't notice a wait at all (0.10 seconds). After that each extra move ahead took nearly four times as long as the one before, so depth 5 was 0.37 seconds, depth 6 was 1.36 and depth 7 was 5.29. I did not run depth 8 because going by the pattern it would be about 20 seconds a move, and Tia would have walked off.

The wins were less tidy. At depth 1 the computer is rubbish and won 9 games out of 50. Depth 4 won 41, which I would have been happy with. The best was depth 6, which won 48 out of 50 (96%) and lost 2. Then depth 7 did worse! It only won 39, with 1 draw and 10 losses, even though it was thinking for nearly four times as long. The same sort of thing happened lower down, where depth 5 won 35 and depth 4 had won 41.

I checked my code for a bug because of this and I don't think there is one. My best guess is that when the depth is an odd number the last move the computer looks at is its own, so it stops before it sees the reply and thinks the position is better than it really is. I have not proved that.

Figure 14: line graph of games won at each depth

## Test table

| Test No. | What I tested | Expected | Actual | Pass? |
|---|---|---|---|---|
| 21 | Average time at depth 6 | Under 2 s | 1.36 s | Pass |
| 22 | Average time at depth 7 | Under 2 s | 5.29 s | Fail |
| 23 | Computer blocks three in a row | Blocks it | Blocks it | Pass |
| 24 | Clicking a full column | Message shown | Message shown | Pass |
| 25 | Win on the last empty square | Win shown | Draw shown | Fail (fixed, see 4.5) |

## What I decided

I set the depth to 6. It won more games than any other depth and at 1.36 seconds a move it is inside the 2 second limit, so it meets criterion 6. Depth 7 fails criterion 6 and is not even better at the game.

For criterion 7 I got Tia to play it. At depth 6 she lost every game and said it was "not fair", which I am counting as a pass. I also added an easy mode at depth 2, and she won 3/5 on that.

## Evaluation of this test

- 50 games each is enough to see that 6 beats 7 but I would not trust it for small differences, like between depth 4 and depth 5.
- All the games were against my own bot, so 96% is not how often it would beat a person who is good at the game.
- The times are only for my laptop. On the school computers it would probably be quicker, and depth 7 might fit in the limit there, but I would still not use it because of the wins.
- If I had more time I would teach it to look at the middle columns first, because then alpha-beta can skip more of the bad moves and it could look further in the same time.
