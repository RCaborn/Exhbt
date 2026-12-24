# LUMP: a front bike light that survives a winter commute

Product Design, Year 2, Project report

## The idea

Most cheap lights I've owned died in one of two ways. The little rubber strap snapped or the battery gave up on the way home in January. LUMP is a front light in a printed case with one replaceable cell, a big sealed switch you can work in gloves and a strap you can swap for a bootlace. I set myself three targets at the start: it should run for at least 4 hours on a full charge, cost me under £18 in parts, and still work after being rained on.

## Making it

Version one was a brick. Version two had the USB port on the bottom, which is where the water goes. The version tested here (v3) has the port under a lip at the back and an O-ring between the two halves of the case. The case takes 62 g of PETG and prints in one go without supports. I used a single 18650 cell because you can buy one anywhere and because it makes the light a nice thickness to hold. The driver board keeps the LED fairly steady as the battery drops and then cuts off to protect the cell.

I gave v3 to four people on my course to use with ski gloves on. All of them could turn it on. Two of them turned it off again by accident while they were putting it on the handlebars, so the switch now needs a longer press.

Fig. 5 Exploded view, v3

## Battery test

I ran the light from a full charge until it cut out, six times, always on the high setting. A logger wrote down the battery voltage, the temperature at the case and the light level at 1 m every ten minutes. Three runs were on my desk at about 20 to 22 °C. The other three were in the bottom of the fridge at 2 to 4 degrees C, because I had an idea the cold would matter and it was February.

The run time is from "light on" to the first reading where the light is off. The logger carries on for a couple of readings after that, so the end of each run in the file is not the end of the light. Since it only looks every 10 minutes, each time could be up to ten minutes too long.

run
where
minutes
1
desk
310
2
desk
290
3
desk
320
4
fridge
200
5
fridge
180
6
fridge
210

On the desk it beat the 4 hour target (240 min) every time. The shortest warm run was 290 minutes and the average was 307, or 5 h 07. In the fridge it missed every time. The longest cold run was 210 minutes, half an hour short, and the average was 197 (3 h 17). The cold took about 36% off the run time.

11

Figure 6. Light level during runs 1 and 5

So I can't say the light meets its battery target. It meets it in a warm room. The whole point was a winter commute, which makes the fridge runs the ones that count. For most people's ride it is still fine, since 3 hours is several trips, but the packaging would have to say 3 hours and not 5.

The light itself fades gently while it's running. In run 1 it went from 413 lux to 349 before it cut out. There is no low battery warning at all, which I now think is a worse problem than the run time. You would go from a decent light to none in the middle of a road.

A few bits of the log are untidy. The lead came loose for one reading in run 2 and one in run 5, one line in run 1 got written twice, and I'd reset the logger's clock format before run 3 so its dates are the other way round. None of it changes when the light went out.

## What it costs

Cell £4.20
Driver board £3.10
LED and star board £2.35
Strap and screws £1.60
USB-C charge board £1.45
Case, 62 g of PETG at 2p £1.24
Lens £1.15
Switch £0.90
O-rings (2) 36p
Total £16.35

That is £1.65 under the target. The strap and screws were already in my drawer, but I've counted them at what they'd cost. It doesn't include my time, postage or the two versions that went in the bin. The cell is the most expensive part, about a quarter of the total.

## Water

I put it under the shower for a while and then opened it up. There was no water inside. That's not a proper rating test and I wouldn't claim one.

## Conclusion

LUMP came in under budget at £16.35 and stayed dry. It passed the four hour battery target at room temperature and failed it in the cold. Next I'd try a bigger cell or a sleeve to keep the cell warm, then run it again in the fridge, and add a warning blink at about 3.5 volts. I only tested one light, three times each way, so I'd want to build a second to see if this one is typical.
