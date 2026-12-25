# Design and test of a second order low pass filter

I designed an anti-aliasing filter for a sensor front end with a cut-off of about 1 kHz, using a unity gain Sallen-Key stage with a near Butterworth response.

With R1 = R2 = 10 k, C1 = 22 nF and C2 = 10 nF the calculated natural frequency is 1073 Hz, Q is 0.74 and the expected -3 dB point is 1123 Hz. I built it on breadboard with a TL072, drove it with a 2 V peak to peak sine from the signal generator, and read input, output and phase on the oscilloscope at 20 frequencies from 20 Hz to 50 kHz.

The measured passband gain was -0.11 dB, and the -3 dB frequency, interpolated between readings, was 1084 Hz. This is 3.4% below the calculated value, which is within what 5% and 10% tolerance parts could give. Between 5 kHz and 10 kHz the gain fell by 11.9 dB, close to the 12 dB per octave expected of a second order filter. Figure 2 is the Bode magnitude plot with the theoretical curve.

At 50 kHz the output was only about 16 mV and mostly noise on the scope, so I did not record a phase there and I would not trust that amplitude. Probe loading and breadboard capacitance were not considered. I did not measure the actual capacitor values, which is the obvious thing to do if I want to explain the difference in cut-off.

Next time I would measure the components on the LCR meter first and use averaging on the scope for the high frequency points.
