/** More titles written by hand, for the made-up tables: `yes` is true and shown, `no` is false, `away` is about numbers that aren't drawn. Keys are places in MESSY and MESSY2, counted from 1. */
export const TITLES72: Record<
  number,
  {
    yes: string[];
    no: string[];
    away?: string[];
    /** True, and refused all the same: the number is a rounding nobody in the material made. */ rule?: string[];
  }
> = {
  1: {
    yes: ["Dry sand stunted sunflowers most, at 31 cm", "Watered loam grew the tallest plants"],
    no: ["Dry loam grew shorter plants than dry sand", "Watering made no difference in sand"],
  },
  2: {
    yes: ["Rye rose the least of the four flours", "Wholemeal rose 21 mm less than plain white"],
    no: ["Rye rose higher than wholemeal", "Plain white made the tallest loaf"],
  },
  3: {
    yes: ["The group that saw a worked example scored 14.2 out of 20", "Going straight to questions gave lower quiz scores"],
    no: ["Going straight to questions gave higher scores", "Both groups scored the same on the quiz"],
  },
  4: {
    yes: ["Mill Road fell from 2,140 visits to 1,310 by February", "Station Road was busier than Mill Road from November"],
    no: ["Station Road lost visitors every month", "Mill Road had more visits than Station Road in January"],
  },
  5: {
    yes: ["Ash had the widest gap between its north and south sides", "Lichen was thinnest on the beech"],
    no: ["Lichen covered more of the south side on all three trees", "Beech had the most lichen"],
  },
  6: {
    yes: ["Drink was the smallest cost, at £240", "Food and the venue together cost £1,075"],
    no: ["The venue was the biggest cost", "Staff cost less than drink"],
  },
  7: {
    yes: ["The blunt nose flew the shortest distance", "The glider beat the wide wing by 1.4 m"],
    no: ["The glider flew furthest", "The blunt nose flew further than the glider"],
  },
  8: {
    yes: ["The face paint stall lost £54", "Cakes made £133 more than books"],
    no: ["Every stall made money", "The tombola lost the most money"],
    away: ["The cake stall took £412 and spent £96"],
  },
  9: {
    yes: ["The pond was more than twice as warm in May as in early March", "The pond cooled a little in mid April before warming again"],
    no: ["The pond warmed at every visit", "The pond was coldest in April"],
  },
  10: {
    yes: ["No time was the top reason for boys and for girls", "Having nothing in was the least common reason"],
    no: ["More boys than girls weren't hungry", "Nothing in was the top reason for girls"],
  },
  11: {
    yes: ["One in four Year 11 pupils cycled to school", "Year 9 pupils were likelier to cycle than Year 11"],
    no: ["A bigger share of Year 11 cycled", "Half of Year 9 cycled to school"],
  },
  12: {
    yes: ["Aluminium warmed least, by 8.2 °C", "Iron warmed almost as much as copper"],
    no: ["Aluminium warmed more than iron", "Iron warmed the most"],
    away: ["Copper was heated for 120 seconds"],
  },
  13: {
    yes: ["The steel ball left a crater three times as wide as the marble's", "The golf ball's crater was 6.8 cm wide"],
    no: ["The marble left the widest crater", "The golf ball left a wider crater than the steel ball"],
    away: ["The golf ball weighed 45.9 g and the marble 5.4 g"],
  },
  14: {
    yes: ["The new route saved nine minutes in the evening", "Midday trips were shortest on both routes"],
    no: ["The new route was slower in the morning", "The old route was quicker at midday"],
  },
  15: {
    yes: ["Cold held the seeds back, with 22% up in the fridge", "The windowsill and the cupboard were two points apart"],
    no: ["The fridge gave the best germination", "The cupboard did worse than the fridge"],
  },
  16: {
    yes: ["Nearly five times as many people noticed the sign after the move", "Only three of 20 people noticed the sign before it moved"],
    no: ["Fewer people noticed the sign after the move", "Half of people noticed the sign after the move"],
  },
  17: {
    yes: ["The 0.5% dose raised heart rate by 69 beats a minute", "Without caffeine the heart beat 182 times a minute"],
    no: ["Caffeine slowed the heart at every dose", "The 0.1% dose gave the fastest heart rate"],
  },
  18: {
    yes: ["Friday was the best day in both years", "Tuesday was the only day that took less in 2024"],
    no: ["Takings fell on Fridays in 2024", "Takings rose on every day of the week"],
  },
  19: {
    yes: ["Three layers kept the water 19 °C hotter than none", "The first layer made the biggest difference"],
    no: ["The third layer made the biggest difference", "Extra layers cooled the water faster"],
  },
  20: {
    yes: ["Open B lost the most water, 104 ml"],
    rule: ["Both shaded plots lost about 40 ml"],
    no: ["Shaded plots lost more water than open ones", "Shade A lost the least water"],
  },
  21: {
    yes: ["Tutored pupils gained 9.5 marks on average", "Pupils without a tutor gained less"],
    no: ["Pupils without a tutor gained more", "Tutoring doubled the gain in marks"],
  },
  22: {
    yes: ["The online appeal raised the least, £410", "The raffle raised more than twice as much as the online appeal"],
    no: ["The raffle raised the most", "The online appeal beat the raffle"],
  },
  23: {
    yes: ["Hillside sent in fewer than five flood reports", "Marsh Lane had more flood reports than Priory"],
    no: ["Priory had the most flood reports", "Hillside had more reports than Priory"],
  },
  24: {
    yes: ["The club lost 207 members in five years", "Membership fell every year from 2019"],
    no: ["Membership grew after 2021", "The club lost most members between 2023 and 2024"],
  },
  25: {
    yes: ["Year 8 had more late marks than Year 10 in every half term", "Year 10 lateness barely moved all year"],
    no: ["Year 10 was late more often than Year 8", "Year 8 lateness peaked in the summer"],
  },
  26: {
    yes: ["Only six of 58 people under 35 had a will", "Having a will gets more common with age"],
    no: ["Most people aged 35 to 64 had a will", "Younger people were likelier to have a will"],
  },
  27: {
    yes: ["38 people strongly agreed the park is safe by day", "More people disagreed than agreed that it is safe after dark"],
    no: ["Most people felt safe after dark", "Nobody disagreed that the park is safe by day"],
  },
  28: {
    yes: ["The detached house used the most water, 596 litres a day", "The flat had one person and used the least water"],
    no: ["The flat used the most water", "Homes with more people used less water"],
  },
  29: {
    yes: ["Typing was slowest with talk radio on", "Music made almost no difference to typing speed"],
    no: ["Talk radio gave the fastest typing", "Music slowed typing more than talk radio did"],
  },
  30: {
    yes: ["Hardly any bees went to the marigolds", "Foxglove had about half as many bees as lavender"],
    no: ["Marigold drew more bees than foxglove", "Borage drew the most bees"],
  },
  31: {
    yes: ["Lettuce in deep shade weighed least", "Half shade added 46 g over full sun"],
    no: ["Lettuce grew best in full sun", "Deep shade gave heavier lettuce than half shade"],
  },
  33: {
    yes: ["Rock salt lowered the freezing point to −7 °C", "Brine froze at a lower temperature than rock salt"],
    no: ["Plain water had the lowest freezing point", "Rock salt lowered the freezing point more than brine"],
  },
  34: {
    yes: ["Our crew's best finish was 2nd, in the last race", "The crew came 5th twice"],
    no: ["Our crew won the last race", "Our crew slipped from 2nd to 6th"],
  },
  35: {
    yes: ["Own-brand beans cost about a quarter of the big brand's price", "Tea showed the biggest saving, £1.85"],
    no: ["Big brand bread was cheaper than own brand", "Own-brand rice cost more than the big brand"],
  },
  36: {
    yes: ["Defenders were slowest to react, at 247 ms", "Forwards reacted 14 ms slower than goalkeepers"],
    no: ["Forwards reacted quickest", "Midfielders reacted faster than forwards"],
  },
  37: {
    yes: ["Bradford had the coldest January night at −0.3 °C", "The two towns on the coast were the mildest"],
    no: ["Whitby was the coldest town", "Towns nearer the sea had colder nights"],
  },
  38: {
    yes: ["Tyler was killed a month after the revolt broke out"],
    rule: ["The revolt came more than 30 years after the Black Death"],
    no: ["The Statute of Labourers came after the revolt", "The third poll tax came before the Black Death"],
  },
  39: {
    yes: ["The right hand still hit more targets after practice", "The left hand gained 13 hits"],
    no: ["Practice helped the right hand more", "The left hand did better than the right after practice"],
  },
  40: {
    yes: ["Cai added 23 seconds to a plank in four weeks", "Only Dee held on for less time at week 4"],
    no: ["Everyone held a plank longer after four weeks", "Ben held the shortest plank"],
  },
  41: {
    yes: ["Compost held three times as much water as the sand mix", "The sand mix held less than 10% water"],
    no: ["Plain soil held the most water", "The sand mix held more water than plain soil"],
  },
  42: {
    yes: ["Over a quarter of Monday appointments were missed", "Thursday had the fewest missed appointments"],
    no: ["Friday had the highest share of missed appointments", "Half of Monday appointments were missed"],
  },
  43: {
    yes: ["Roots were shorter at 10 mg/l and gone at 100", "Low doses of copper barely changed root length"],
    no: ["Roots grew longer with more copper", "Roots stopped growing at 1 mg/l of copper"],
  },
  44: {
    yes: ["Tea, Cake & Co sold less than half as many as Café Nérò", "Bread & Butter came second with 268 coffees"],
    no: ["Bread & Butter sold the most coffees", "Tea, Cake & Co sold more than Bread & Butter"],
  },
  45: {
    yes: ["An awning kept the pavement at 35.6 °C", "Tree shade was slightly cooler than an awning"],
    no: ["The awning was the coolest spot", "Full sun was cooler than tree shade"],
    away: ["The air was 28 °C in the sun and 26 °C under the tree"],
  },
  46: {
    yes: ["Portobello sold the least of the three shops", "Morningside sold £6,120"],
    no: ["Portobello sold more than Morningside", "Morningside had the highest sales"],
  },
  48: {
    yes: ["Riverside was the only ward where turnout fell", "Abbey's turnout rose by 7.7 points"],
    no: ["Turnout rose in all three wards", "Central's turnout rose most"],
  },
  49: {
    yes: ["Interval training added 6.5 ml/kg/min in eight weeks", "Both groups were fitter by week 8"],
    no: ["Steady running raised fitness more", "The interval group's fitness fell after week 4"],
  },
  50: {
    yes: ["The south wall lost the least heat", "The north wall lost nearly twice as much heat as the south wall"],
    no: ["The east wall lost the most heat", "The south wall lost more heat than the west wall"],
  },
  51: {
    yes: ["Bread in the fridge lasted 21 days before mould", "The kitchen bread was mouldy two days after the bathroom's"],
    no: ["The fridge bread went mouldy first", "Bread lasted longest in the bedroom"],
  },
  52: { yes: ["Willow had the fewest galls", "Elm had nine galls on its branch"], no: ["Willow had more galls than elm", "Elm had the most galls"] },
  53: {
    yes: ["In half term the 36 bus beat its timetable by three minutes", "School days added seven minutes to the 36 bus"],
    no: ["The bus was slower in half term", "The 36 bus kept to its timetable on school days"],
  },
  54: {
    yes: ["The hall had the freshest air, at 640 ppm", "Room 12 had three times the carbon dioxide of the hall"],
    no: ["The hall had the most carbon dioxide", "Room 4 had more carbon dioxide than Room 7"],
  },
  55: {
    yes: ["Maths 2 peaked highest, at 2,050 ppm", "Music and Maths 2 went over the guideline"],
    no: ["Every room went over the guideline", "The library went over the guideline"],
  },
  56: {
    yes: ["Both fields had more worms in autumn", "The undrained field had only nine worms in spring"],
    no: ["The undrained field had more worms", "Worm numbers fell in the autumn"],
  },
  57: {
    yes: ["The bus took more than twice as long as walking", "Cyclists needed 19 minutes door to door"],
    no: ["The bus was the quickest way to school", "Cycling was quicker than walking"],
    away: ["Cyclists travelled 3.4 miles and walkers 0.7"],
  },
  58: {
    yes: ["Fewer than half the dogs were rehomed in a month", "Cats found homes faster than dogs or rabbits"],
    no: ["Dogs were the likeliest to be rehomed", "Most rabbits were rehomed within a month"],
  },
  59: {
    yes: ["Hedgehog sightings are down from 96 to 38", "Sightings more than halved in three years"],
    no: ["Hedgehog sightings have risen since 2021", "Sightings fell from 71 to 38 between 2021 and 2022"],
  },
  60: {
    yes: ["Two-finger typists made no more mistakes than touch typists", "Thumbs on a phone made 6.4 errors in every 100 words"],
    no: ["Touch typing gave the most errors", "Two fingers made twice as many errors as touch typing"],
    away: ["Touch typists managed 51 words a minute against 27"],
  },
  61: {
    yes: ["The new filter beat the old one at every flow", "The old filter dropped to 62% at the fastest flow"],
    no: ["The old filter removed more grit at every flow", "The new filter removed less grit than the old one at 6"],
  },
  62: {
    yes: ["Starts fell by 2,160 in ten years", "The 2020 figure is missing from a steady fall"],
    no: ["Apprenticeship starts have grown since 2014", "Starts rose between 2018 and 2022"],
  },
  63: {
    yes: ["Homes near the station gained £42k in two years", "Prices in the rest of the town rose only £8k"],
    no: ["Prices near the station fell between 2022 and 2024", "Prices rose more in the rest of town"],
  },
  64: {
    yes: ["P4 slowed the most after a night awake", "P6 lost only 18 ms after a night awake"],
    no: ["P6 slowed the most after a night awake", "Reactions were faster after a night awake"],
  },
  65: {
    yes: ["Sunday was the least popular day", "Nearly a third of voters chose Thursday"],
    no: ["Most voters chose Tuesday", "Sunday beat Thursday"],
  },
  66: {
    yes: ["Church Street lost about half its traffic", "The bypass took 445 more vehicles a day"],
    no: ["Traffic fell on all three roads", "Mill Lane got busier"],
  },
  67: {
    yes: ["Vinegar scored 8 out of 10 for shine", "Cola cleaned no better than water"],
    no: ["Cola cleaned the coin best", "Milk cleaned better than water"],
  },
  68: {
    yes: ["Exercise raised the average pulse from 71 to 124", "Five minutes on, pulses had dropped by 36 beats"],
    no: ["Pulses were back to normal five minutes later", "Pulses fell straight after exercise"],
  },
  69: {
    yes: ["Blue let through the least light", "Green let through 13 points less light than red"],
    no: ["Blue let through more light than green", "The green filter let the most light through"],
  },
  70: {
    yes: ["Barley was the only crop to gain in the dry year", "Oats lost much less than wheat"],
    no: ["Every crop lost yield in the dry year", "Oats lost more than wheat"],
  },
  71: {
    yes: ["Cy took 41 seconds off the mile", "Ana ran the fastest mile, 7:10"],
    no: ["Bo ran the fastest mile", "Ana got slower in the second month"],
  },
  72: {
    yes: ["Some women got the vote ten years before all women", "The WSPU was formed six years after the NUWSS"],
    no: ["The WSPU was formed before the NUWSS", "All women over 21 could vote before 1918"],
  },
};
