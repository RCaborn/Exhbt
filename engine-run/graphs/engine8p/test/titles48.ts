/**
 * Titles written by hand for the 48 sample projects, unlike the ones Haiku gave. `yes` is true of the copied rows and
 * shown by them. `no` is false. `away` is true in the write-up, or close to it, and about numbers that aren't on the graph.
 */
export const TITLES: Record<string, { yes: string[]; no: string[]; away?: string[] }> = {
  "01": {
    yes: ["Day 2's small swings came within 0.02 of the accepted 9.81", "Large swings gave a lower g than small ones"],
    no: ["Large swings came closer to 9.81 than small ones", "Small swings gave g of 9.31"],
  },
  "02": {
    yes: ["People were 14 ms slower with a phone on the desk", "Reactions were quicker with the phone in another room"],
    no: ["Reactions were faster with the phone on the desk", "The phone on the desk slowed reactions by 41 ms"],
    away: ["Accuracy held at about 94% with or without the phone"],
  },
  "03": {
    yes: ["40% glass fell below the design strength at 28 days", "Strength fell as more sand was replaced by glass"],
    no: ["30% glass fell below the design strength at 28 days", "Concrete was stronger at 7 days than at 28"],
    away: ["Slump dropped from 75 mm to 35 mm at 40% glass"],
  },
  "04": {
    yes: ["The widest hedge had the most bird species", "H07 had only 4 species despite being 5.2 m wide"],
    no: ["The narrowest hedge had the most species", "H07 had the most bird species"],
    away: ["The survey counted 1,085 birds of 26 species"],
  },
  "05": {
    yes: ["Youth employment rose slightly more in other areas than rise areas", "Employment rose 0.8 points in the rise areas"],
    no: ["Youth employment fell in the rise areas", "Rise areas gained more than other areas"],
    away: ["Youth pay rose from £7.09 to £7.76 in rise areas"],
  },
  "06": {
    yes: ["The cache made no difference to a typical request", "p99 fell from 1,652.8 ms to 372.1 ms"],
    no: ["The cache slowed the slowest requests", "The cache halved the median response time"],
    away: ["The average request fell from 173.1 ms to 79.4 ms"],
  },
  "07": {
    yes: ["Hand cleaning went from 59% to 81% once the poster was up", "Hands were cleaned 74% of the time in weeks 19-26"],
    no: ["Hand cleaning kept rising after week 18", "Hand cleaning fell after the poster"],
  },
  "08": {
    yes: ["Takings rose £56 a day with the card over all days", "Leave out the heatwave and takings rose only £21 a day"],
    no: ["Takings fell once the card came in", "Normal-weather takings rose by 12.6% with the card"],
    away: ["Spend per sale stayed flat at about £6", "Card use grew from 9% of sales to 33%"],
  },
  "09": {
    yes: ["The Schools Act became law two years after the mill fire", "The commission was appointed four months after the fire"],
    no: ["The mill fire came before the Lowe ruling", "The commission was appointed after the election"],
  },
  "10": {
    yes: ["New signs let five of six people find the hours", "Only one in six found the hours with the old window"],
    no: ["More people found the hours with the old window", "Three of six found the hours with new signs"],
  },
  "11": {
    yes: ["Judges let in 44% of late claims after Saltmere, from 11%", "Four times as many late claims were let in after Saltmere"],
    no: ["Fewer late claims were let in after Saltmere", "Most late claims were let in after Saltmere"],
  },
  "12": {
    yes: ["Pebbles were roundest at the far end of the beach, 0.66", "Roundness rose from 0.38 to 0.66 along the beach"],
    no: ["Pebbles get less round from west to east", "Pebbles were roundest at 200-550 m"],
    away: ["Mean pebble size fell from 65.4 mm to 36.9 mm"],
  },
  "21": {
    yes: ["The reaction ran 15 times faster at 54.7 °C than at 15.2 °C", "The rate constant rose at every step up in temperature"],
    no: ["The reaction slowed as it warmed", "The rate constant tripled with each 10 °C rise"],
  },
  "22": {
    yes: ["Ten of 12 players got quicker over 20 m", "Only P02 and P04 were slower after the training"],
    no: ["Every player was quicker after six weeks", "P04 improved the most"],
    away: ["Jump height barely changed over six weeks"],
  },
  "23": {
    yes: ["Nine in ten students working over 24 hours slept under 7", "Short sleep was least common among students with no paid work"],
    no: ["Short sleep was most common among students with no paid work", "Students who worked longer hours were less likely to sleep under 7 hours"],
  },
  "24": {
    yes: ["Only the upright bars broke below the bracket's working stress", "Flat bars were nearly three times as strong as upright ones"],
    no: ["Upright bars were the strongest", "Bars printed on edge broke below the working stress"],
    away: ["Upright bars stretched only 1.3% before breaking"],
  },
  "25": {
    yes: ["Hobbin & Rye's margin fell every year from FY2020", "Tarrowgate went from a loss to a 5.4% margin in four years"],
    no: ["Hobbin & Rye's margin grew every year", "Tarrowgate passed its 5% target in FY2023"],
    away: ["Gross margins ended level at 36%"],
  },
  "26": {
    yes: ["Every starting group beat the 3-mark gain expected without the scheme", "The lowest starters gained nearly twice as much as the highest"],
    no: ["Pupils who started highest gained most", "Pupils starting on 26 or more gained less than expected"],
    away: ["The class average rose from 22.3 to 29.7"],
  },
  "27": {
    yes: ["Men played four in five of the expert parts", "Women were cast as the expert 8 times in 41"],
    no: ["Women had most of the expert parts", "Men played 8 of the 41 expert parts"],
    away: ["Women had 56 of the 84 user parts"],
  },
  "28": {
    yes: ["Nitrate jumped between the weir and the footbridge below the works", "The spring head stayed at or below 0.1 mg/l all year"],
    no: ["Every site passed the 11.3 limit in summer", "Footbridge nitrate fell from May to July"],
  },
  "29": {
    yes: ["The local history room still misses the 2% target", "The entrance lost daylight while every other room gained"],
    no: ["All five rooms reach 2% daylight in the final design", "The children's room lost daylight in the final design"],
  },
  "30": {
    yes: ["A single tree was the weakest of the four models", "The boosted tree led logistic regression by only 0.011"],
    no: ["Random forest scored highest", "The single tree beat logistic regression"],
    away: ["Saying every bike is fine scored 88.4% on accuracy"],
  },
  "31": {
    yes: ['"Harbour" almost disappears in the inland chapters', '"Harbour" is more than twice as common after the return'],
    no: ['"Harbour" is most common in the inland chapters', '"Harbour" is rarer after the return than in the town'],
  },
  "32": {
    yes: ["All three fridge runs fell short of four hours", "The longest run lasted 320 minutes on the desk"],
    no: ["Every run lasted at least four hours", "The light ran longer in the fridge than on the desk"],
    away: ["The whole light cost £16.35 to build"],
  },
  "41": {
    yes: ["Only insertion date and dressing reached the 90% target in March", "VIP scoring more than doubled, from 35% to 74%"],
    no: ["All seven standards rose after the sticker", "Removal documentation improved from January to March"],
  },
  "42": {
    yes: ["Span scores were within 0.3 of each other in both rooms", "Memory span was almost the same with or without the phone"],
    no: ["Span was higher with the phone on the desk", "The phone on the desk cut span by three points"],
    away: ["Students felt twice as distracted with the phone on the desk"],
  },
  "43": {
    yes: ["Passengers waited 7.26 minutes on average, not the timetabled 5", "Evenly spaced buses would cut the wait to about five minutes"],
    no: ["Waits were shorter with the buses as they came", "Evenly spaced buses would mean a longer wait"],
    away: ["A quarter of the gaps were over 15 minutes"],
  },
  "44": {
    yes: ["Model B gained nine points in dim light", "Normal-light accuracy barely changed between the two models"],
    no: ["Model B was worse in dim light", "Accuracy rose in all three lighting conditions"],
    away: ["Overall accuracy rose from 79.5% to 82.7%"],
  },
  "45": {
    yes: ["How-to posts had more than twice the click rate of price posts", "Price posts reached the most people but had the lowest click rate"],
    no: ["Price posts had the highest click rate", "How-to posts reached the most people"],
  },
  "46": {
    yes: ["Only the 60 s rest kept sprinters under the 5% stop line", "Sprinters slowed nearly four times as much with 20 s rest"],
    no: ["Longer rest slowed sprints more", "All three rests stayed under the coaches' stop line"],
    away: ["Heart rate stayed above 170 bpm in all three sessions"],
  },
  "47": {
    yes: ["Pebbles in the east were about half the size of those in the west", "Pebble size fell from 59.7 mm to 31.5 mm along the bay"],
    no: ["Pebbles get bigger from west to east", "Pebble size fell at every site from west to east"],
    away: ["Beach angle rose from 6.7° to 11.1° along the bay"],
  },
  "48": {
    yes: ["Only the 2 mm gap went over the 70 °C limit", "The 4 mm gap ran 13.6 °C cooler than the 2 mm gap"],
    no: ["The 2 mm gap ran coolest", "The 8 mm gap broke the 70 °C limit"],
    away: ["Thermal resistance was lowest at 4 mm, 1.94 K/W"],
  },
  "49": {
    yes: ["Every extra percent of psyllium up to 3% softened the bread", "A fourth percent of psyllium made no difference to firmness"],
    no: ["The control loaf was the softest after three days", "4% psyllium gave the firmest bread"],
    away: ["Moisture rose with every addition of psyllium"],
  },
  "50": {
    yes: ["Three of four rooms now meet the 0.8 s limit", "The drama studio fell from 1.62 s to 1.01 s and still misses"],
    no: ["All four rooms now meet the 0.8 s limit", "The panels made the food room more echoey"],
    away: ["The low notes fell by only 0.06 to 0.09 s"],
  },
  "51": {
    yes: ["Beer retailers peaked at 41 in 1865 and then fell away", "Temperance houses overtook beer retailers by 1905"],
    no: ["Inns fell in every directory after 1855", "Beer retailers outnumbered inns in 1865"],
    away: ["Each inn served 398 people by 1905, up from 156", "Inns per person fell as the town grew from 9,207 to 27,094"],
  },
  "52": {
    yes: ["Fast clips sounded happier in both keys", "A fast minor tune scored higher than a slow major one"],
    no: ["Slow tunes sounded happier than fast ones", "Minor tunes sounded happier than major ones"],
  },
  "61": {
    yes: ["S17 is faintest six tenths of the way through its cycle", "The star fades for longer than it brightens"],
    no: ["S17 is brightest in the middle of its cycle", "S17 fades quickly and brightens slowly"],
  },
  "62": {
    yes: ["Tilly barked 128 seconds less with the radio on", "Only Pepper, Kip and Toffee barked longer with the radio on"],
    no: ["Every dog barked less with the radio on", "Kip barked less with the radio on"],
  },
  "63": {
    yes: ["Route 11 lost the most trips for each 10% on the fare", "Hospital and village routes lost the least, 1.8%"],
    no: ["Trips rose on all six routes after the fare went up", "The village route lost the most trips"],
    away: ["Weekly takings rose from £98,378 to £107,947"],
  },
  "64": {
    yes: ["Interpolation search hardly slowed as the list grew", "At 262,144 items linear search took 3,346.75 µs and binary 3.40"],
    no: ["Binary search was the slowest on long lists", "Linear search was fastest at every size"],
  },
  "65": {
    yes: ["Turmeric faded most, reaching 32.7 after 80 hours", "Four of five dyes passed the fading limit by 80 hours"],
    no: ["Indigo faded more than any other dye", "Madder stayed under the fading limit for 80 hours"],
  },
  "67": {
    yes: ["A clear day gave nearly twice the power of thin cloud", "Power at 45 degrees was within 0.7 W of the peak"],
    no: ["Power peaked at 45 degrees on both days", "The panel gave more power under thin cloud"],
  },
  "68": {
    yes: ["People spoke 0.22 syllables a second faster to friends", "Speech rates to friends and to customer service were close"],
    no: ["People spoke faster to customer service than to friends", "Calls to friends were twice as fast"],
    away: ["Personal calls lasted longer, 187 s against 155 s"],
  },
  "69": {
    yes: ["The wait for a judgment more than doubled in five years", "Waits have been over the eight week target since 2021"],
    no: ["Waits fell every year from 2019", "The wait first passed eight weeks in 2020"],
    away: ["The number of judges sitting fell from 9 to 5"],
  },
  "70": {
    yes: ["Pavement parking doubled on Foundry Lane", "Dunmore Road saw the biggest fall, from 58 cars to 22"],
    no: ["Pavement parking fell on all nine streets", "Elm Grove had fewer cars on the pavement afterwards"],
    away: ["Parking at 7pm fell from 143 cars to 87"],
  },
  "71": {
    yes: ["Students on phones under 30 minutes slept best, at 52%", "About the same share slept 7 hours in every phone-time group"],
    no: ["Students on their phones over 3 hours slept least", "Seven-hour sleep fell steadily with phone time"],
    away: ["Most students keep the phone beside the bed"],
  },
  "72": {
    yes: ["The stall finished £3,769 up after 12 weeks", "The running total stayed below zero until week 7"],
    no: ["The stall broke even in week five", "The stall lost money every week"],
    away: ["Stock cost the stall £9,125 over the run"],
  },
};
