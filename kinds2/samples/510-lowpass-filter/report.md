# Second-order low-pass filter: does it match the theory?

The task was to build a Sallen-Key low-pass filter and compare its gain and phase with what the component values predict. I used R1 = R2 = 10 kΩ, C1 = 22 nF and C2 = 10 nF with a TL081. From the formulae this gives a natural frequency of 1073 Hz, a Q of 0.74 and a -3 dB point of 1123 Hz.

I drove the circuit with a sine wave of about 2 V peak to peak and recorded input, output and phase on the oscilloscope at 24 frequencies from 20 Hz to 200 kHz. Gain in dB is 20 log10(Vout/Vin).

Figure 1 shows measured gain and phase against the theoretical curves. The passband gain was 0.0 dB. The measured -3 dB frequency, found by interpolating between readings, was about 1032 Hz, which is 8% below the prediction. Capacitor tolerance of 5 or 10% is enough to explain that. From 5 kHz to 10 kHz the gain fell by 11.9 dB, close to the 12 dB per octave expected. Phase was -88.2° at 1 kHz, near the -90° expected around the natural frequency.

At the top end the filter stops behaving. At 200 kHz theory gives -91 dB but I measured -51 dB. I think this is the signal getting through C1 to the output, because the op-amp cannot hold its output impedance low at high frequency. The point at 700 Hz sits below the curve and I suspect I misread the output there.

The limits are that I only have a few readings near the corner, the scope's amplitude reading is noisy when the output is a few millivolts, and I did not measure the actual capacitor values. One phase reading at 100 kHz is missing because the scope would not give a value.

Next time I would measure both capacitors on the LCR meter first and use those values in the theory, so I could tell tolerance apart from anything else.
