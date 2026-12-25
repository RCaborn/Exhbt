# How CUBIC and BBR cope with random packet loss

The aim was to measure how much TCP throughput drops when a link loses packets for reasons other than congestion, and whether BBR really does better than CUBIC as people say.

I built a two host topology in Mininet with a 100 Mbit/s bottleneck and about 40 ms round trip time. netem added random loss at 0, 0.1, 0.5, 1, 2, 5 per cent. For each setting I ran iperf3 for 30 seconds, five times per algorithm. I report medians because one CUBIC run at 1% came out far higher than the others (48.7 Mbit/s), and one BBR run at 2% failed to write a result.

With no loss the two are almost level: CUBIC 94.8 and BBR 92.3 Mbit/s. At just 0.1% loss CUBIC falls to 70.9. At 1% it is 21.6 while BBR still gets 87.4. At 5% BBR has finally started to drop, to 65.7, and CUBIC is at 7.0. Figure 2 shows throughput against loss rate for both.

This fits the theory, since CUBIC treats every lost packet as a sign of a full queue and cuts its window. BBR estimates bandwidth and delay instead.

This is all emulated on one laptop. Real wireless loss comes in bursts, which independent random loss does not copy, and I did not test what happens when both algorithms share the same link, which is where BBR gets criticised.

Next time I would include that fairness test and use a few different round trip times, as 40 ms on its own does not tell you much about long distance links.
