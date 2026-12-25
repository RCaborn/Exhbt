# Double slit pattern measured with a light sensor

I wanted to see how well the Fraunhofer expression (two slits, each of finite width) describes the pattern from the double slit on our bench, and to get the slit width and separation out of it. The slide is labelled 0.04 mm wide and 0.25 mm apart.

A 650 nm laser lit the slide and I moved a light sensor across the screen position, 1.500 m away, in 0.25 mm steps from -30 to +30 mm. I took one dark reading with the laser off (0.071 V) and subtracted it from everything. Then I fitted I(x) = I0 sinc²(πa sinθ/λ) cos²(πd sinθ/λ) with a, d, the centre position and I0 free.

Figure 2 shows the readings with the fitted curve. The fit gave a slit separation d = 0.2509 ± 0.00004 mm and width a = 0.0412 ± 0.00005 mm, both close to the label. The fringes are about 3.9 mm apart and the single slit envelope first reaches zero about 24 mm either side of the centre, so the orders near there are almost missing. The centre of the pattern was at 0.62 mm on my scale and not at zero. Peak height was 4.08 V and the rms residual 18 mV.

One reading at 12.75 mm was about 0.9 V above the curve (I think someone walked past with a phone torch) so I left it out of the fit. One position has no reading because I skipped a line in the log.

The main limit is the sensor's 0.3 mm aperture. It averages over part of a fringe, so the dark fringes never quite reach zero (lowest near the centre was 0.03 V after subtraction). My model does not include this. The quoted errors are from the fit only and do not include the distance measurement, which feeds straight into a and d.

Next time I would use a narrower sensor slit and take the dark reading at both ends of the run, because the room light may have drifted.
