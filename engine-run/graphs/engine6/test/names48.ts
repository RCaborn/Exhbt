/**
 * Other names for the same rows and columns of Haiku's 48 answers, each as true as the ones it gave: longer, shorter,
 * plainer or closer to the write-up. A name is Haiku's to choose, so none of these may be taken for a number that
 * stands in the wrong place. Written by hand from the names alone, before any of them was run. Four of the first sets
 * turned out false when the sources were read again. They are in FALSE48, with others made false on purpose.
 */
export type Named = { rows?: string[]; across?: string[] };
export const NAMES48: Record<string, Named[]> = {
  "01": [
    { rows: ["Big swings", "Small swings"] },
    { rows: ["First day", "Second day"] },
    { rows: ["Large angle runs (day 1)", "Small angle runs (day 2)"] },
  ],
  "02": [{ rows: ["On the desk", "In another room"] }, { rows: ["Phone by them", "Phone out of the room"] }, { rows: ["Desk", "Other room"] }],
  "03": [
    { rows: ["At 28 days", "At 7 days"], across: ["0%", "10%", "20%", "30%", "40%"] },
    { rows: ["28 days", "7 days"], across: ["None", "10% glass", "20% glass", "30% glass", "40% glass"] },
    { rows: ["4 weeks", "1 week"] },
  ],
  "05": [
    { rows: ["Areas with the rise", "Areas without"], across: ["Before the rise", "After the rise"] },
    { rows: ["Ten rise areas", "Fourteen other areas"] },
    { rows: ["Rise", "Comparison"], across: ["Before 2017", "After 2017"] },
  ],
  "06": [
    { rows: ["Median", "75th percentile", "90th percentile", "95th percentile", "99th percentile"], across: ["Cache off", "Cache on"] },
    { rows: ["Half of requests", "p75", "Slowest 10%", "Slowest 5%", "Slowest 1%"], across: ["Without cache", "With cache"] },
    { rows: ["Typical request (p50)", "p75", "Slow (p90)", "Slowest 5% (p95)", "Slowest 1% (p99)"], across: ["Off", "On"] },
  ],
  "07": [
    { rows: ["Before poster", "First 8 weeks after", "Next 8 weeks"] },
    { rows: ["Weeks 1 to 10", "Weeks 11 to 18", "Weeks 19 to 26"] },
    { across: ["Cleaned", "Chances to clean"] },
  ],
  "08": [
    { rows: ["All days", "Without the heatwave"], across: ["Before the card", "After the card"] },
    { rows: ["Every day counted", "Heatwave days left out"], across: ["Before", "After"] },
    { rows: ["With heatwave days", "No heatwave days"] },
  ],
  "10": [
    { rows: ["Old signs", "New signs"] },
    { rows: ["Before (old window)", "After (new signs)"], across: ["Found them", "Asked"] },
    { rows: ["Old window poster", "Three new signs"], across: ["Found hours in time", "People"] },
  ],
  "11": [
    { rows: ["Before Saltmere", "After Saltmere"], across: ["Allowed", "Claims"] },
    { rows: ["2003 to 2014", "2015 to 2023"], across: ["Extended", "All decisions"] },
    { rows: ["Pre-Saltmere", "Post-Saltmere"], across: ["Won", "Decided"] },
  ],
  "12": [
    { across: ["Near the cliff", "Middle of the beach", "Near the harbour"] },
    { across: ["First 150 m", "Middle stretch", "Last stretch"] },
    { rows: ["Roundness"] },
  ],
  "21": [{ rows: ["k"], across: ["15.2 °C", "25.1 °C", "34.8 °C", "45.0 °C", "54.7 °C"] }, { across: ["15", "25", "35", "45", "55"] }],
  "22": [
    { across: ["Week 0", "Week 6"] },
    { across: ["Pre-test", "Post-test"] },
    {
      rows: [
        "Player 1",
        "Player 2",
        "Player 3",
        "Player 4",
        "Player 6",
        "Player 7",
        "Player 8",
        "Player 9",
        "Player 10",
        "Player 12",
        "Player 13",
        "Player 14",
      ],
    },
  ],
  "23": [
    { rows: ["No job", "Up to 8 hours", "9 to 16 hours", "17 to 24 hours", "Over 24 hours"] },
    { rows: ["0 hours", "1-8 hours", "9-16 hours", "17-24 hours", "25+ hours"], across: ["Short sleepers", "All students"] },
    { rows: ["None", "1 to 8", "9 to 16", "17 to 24", "More than 24"], across: ["Slept under 7 hours", "Asked"] },
  ],
  "24": [{ rows: ["Printed flat", "Printed on edge", "Printed upright"] }, { rows: ["Lying flat", "On its side", "Standing up"] }],
  "25": [
    { rows: ["Hobbin", "Tarrowgate"], across: ["2020", "2021", "2022", "2023", "2024"] },
    { rows: ["Hobbin and Rye", "Tarrowgate"], across: ["2019/20", "2020/21", "2021/22", "2022/23", "2023/24"] },
  ],
  "26": [
    { rows: ["Lowest starters", "Middle starters", "Highest starters"] },
    { rows: ["Started on 0 to 15", "Started on 16 to 25", "Started on 26 or more"] },
    { rows: ["15 or below", "16-25", "26+"] },
  ],
  "27": [{ rows: ["Female", "Male"] }, { rows: ["Parts for women", "Parts for men"], across: ["Experts", "All experts"] }],
  "28": [
    { rows: ["Spring head", "Moor Gate", "Hanley Ford", "Low Farm", "Weir", "Footbridge", "Mill Lane", "Allotments", "Road bridge"] },
    {
      rows: ["R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "R9"],
      across: ["October", "November", "December", "January", "February", "March", "April", "May", "June", "July", "August", "September"],
    },
  ],
  "29": [
    { across: ["Before", "After"] },
    { across: ["Scheme 1", "Scheme 2"] },
    { rows: ["Reading", "Children's", "Study", "Entrance", "Local history"], across: ["First", "Final"] },
  ],
  "30": [
    { rows: ["Plain logistic", "One tree", "Forest", "Boosted model"] },
    { rows: ["Logistic", "Decision tree", "Random forest", "Gradient boosting"] },
  ],
  "31": [
    { rows: ["Town chapters", "Inland chapters", "Return chapters"] },
    { rows: ["Chapters 1 to 7", "Chapters 8 to 17", "Chapters 18 to 32"] },
    { rows: ["In town", "Inland", "Back in town"] },
  ],
  "32": [
    { rows: ["Desk 1", "Desk 2", "Desk 3", "Fridge 1", "Fridge 2", "Fridge 3"] },
    { rows: ["Run 1 (warm)", "Run 2 (warm)", "Run 3 (warm)", "Run 4 (cold)", "Run 5 (cold)", "Run 6 (cold)"] },
    { rows: ["Run 1", "Run 2", "Run 3", "Run 4", "Run 5", "Run 6"] },
  ],
  "41": [
    { across: ["Before sticker", "After sticker"] },
    { across: ["First audit", "Second audit"] },
    {
      rows: [
        "Insertion date and time",
        "Reason given",
        "VIP score each shift",
        "Dressing intact",
        "Flush signed",
        "Reviewed by 72 hours",
        "Removal recorded",
      ],
      across: ["Jan", "Mar"],
    },
  ],
  "42": [{ across: ["Desk", "Other room"] }, { across: ["On the desk", "In another room"] }, { across: ["Phone nearby", "Phone away"] }],
  "43": [{ rows: ["If evenly spaced", "Real gaps"] }, { rows: ["Timetable", "Actual"] }, { rows: ["Even gaps", "Uneven gaps"] }],
  "44": [
    { across: ["Standard augmentation", "Brightness augmentation"] },
    { across: ["Standard", "Brightness added"] },
    { rows: ["Bright", "Normal", "Dim"], across: ["Without brightness changes", "With brightness changes"] },
    { rows: ["By the window", "Room light", "Curtains closed"], across: ["A", "B"] },
    { across: ["Model A (standard)", "Model B (brightness)"] },
  ],
  "45": [
    { rows: ["Price posts", "Behind-the-scenes posts", "How-to posts"], across: ["Clicks", "People reached"] },
    { rows: ["Prices", "Behind the scenes", "How to"], across: ["Clicked the link", "Saw the post"] },
  ],
  "46": [
    { rows: ["20 seconds", "40 seconds", "60 seconds"] },
    { rows: ["20 s", "40 s", "60 s"] },
    { rows: ["Shortest rest (20 s)", "Middle rest (40 s)", "Longest rest (60 s)"] },
  ],
  "47": [
    { rows: ["Long axis"], across: ["0 m", "150 m", "300 m", "450 m", "600 m", "750 m", "900 m", "1050 m"] },
    { across: ["Site 1", "Site 2", "Site 3", "Site 4", "Site 5", "Site 6", "Site 7", "Site 8"] },
  ],
  "48": [{ rows: ["2 mm apart", "4 mm apart", "8 mm apart"] }, { rows: ["Narrow (2 mm)", "Medium (4 mm)", "Wide (8 mm)"] }],
  "49": [{ rows: ["No psyllium", "1% psyllium", "2% psyllium", "3% psyllium", "4% psyllium"] }, { rows: ["Control", "1%", "2%", "3%", "4%"] }],
  "50": [
    { rows: ["Maths room", "French room", "Food room", "Drama studio"], across: ["Before panels", "After panels"] },
    { rows: ["Room 12", "Room 14", "Food room", "Drama studio"], across: ["Bare", "With panels"] },
  ],
  "51": [{ rows: ["Inns", "Beer shops", "Temperance"] }, { rows: ["Public houses", "Beerhouses", "Temperance hotels"] }],
  "52": [{ rows: ["Major key", "Minor key"], across: ["Slow tempo", "Fast tempo"] }, { across: ["70 bpm", "150 bpm"] }],
  "62": [{ across: ["Quiet", "Radio"] }, { across: ["Without radio", "With radio"] }, { across: ["Silent house", "Radio playing"] }],
  "63": [
    { rows: ["Hospital", "Station", "University", "Retail park", "Seafront", "Villages"] },
    { rows: ["4", "7", "11", "15", "22", "36"] },
    {
      rows: [
        "Route 4 (Hospital)",
        "Route 7 (Station)",
        "Route 11 (University)",
        "Route 15 (Retail park)",
        "Route 22 (Seafront)",
        "Route 36 (Villages)",
      ],
    },
  ],
  "64": [
    {
      rows: ["Linear search", "Binary search", "Jump search", "Interpolation search"],
      across: ["16", "64", "256", "1,024", "4,096", "16,384", "65,536", "262,144"],
    },
  ],
  "65": [
    { rows: ["Madder red", "Weld yellow", "Indigo blue", "Cochineal pink", "Turmeric yellow"] },
    { across: ["0 h", "10 h", "20 h", "40 h", "80 h"] },
    { across: ["Start", "10 hours", "20 hours", "40 hours", "80 hours"] },
  ],
  "67": [
    { rows: ["Clear day", "Cloudy day"], across: ["Flat", "15", "30", "45", "60", "75", "Upright"] },
    { rows: ["14 October", "21 October"], across: ["0°", "15°", "30°", "45°", "60°", "75°", "90°"] },
  ],
  "68": [
    { rows: ["Personal calls", "Customer service calls"] },
    { rows: ["To a friend", "To a company"] },
    { rows: ["Friends and family", "Service lines"] },
  ],
  "69": [{ rows: ["Median wait, weeks"] }, { rows: ["Typical wait"] }],
  "70": [
    { across: ["Before the scheme", "After the scheme"] },
    { across: ["March", "June"] },
    { rows: ["Alder St", "Brook Terr", "Chapel Row", "Dunmore Rd", "Garnet St", "Hollins Ave", "Inkerman St", "Elm Grove", "Foundry Lane"] },
  ],
  "71": [
    { rows: ["Less than 30 minutes", "30 to 60 minutes", "1-2 hours", "2-3 hours", "More than 3 hours"] },
    {
      rows: ["Under half an hour", "Half an hour to an hour", "One to two hours", "Two to three hours", "Over three hours"],
      across: ["Slept 7+ hours", "Asked"],
    },
  ],
  "72": [
    { rows: ["Running total"] },
    { across: ["Set-up", "Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6", "Week 7", "Week 8", "Week 9", "Week 10", "Week 11", "Week 12"] },
  ],
};
/** Names that aren't true of at least one number under them: a name the source hasn't got, a list moved along by one, a range of its own. Written by hand before any of them was run. */
export const FALSE48: Record<string, Named[]> = {
  "02": [{ rows: ["Phone on desk", "Phone in pocket"] }],
  "03": [{ rows: ["28 day", "14 day"] }, { across: ["0", "5", "10", "15", "20"] }],
  "05": [{ rows: ["Rise areas", "Rural areas"] }],
  "06": [{ rows: ["p50 (median)", "p75", "p90", "p98", "p99"] }],
  "07": [{ rows: ["Before (wk 1-8)", "Weeks 9-16", "Weeks 17-24"] }],
  "08": [{ rows: ["All days", "Heatwave days only"] }],
  "11": [{ rows: ["Before Saltmere (2003–2010)", "After Saltmere (2011–2023)"] }],
  "12": [{ across: ["Cliff end", "Middle", "Harbour end"] }],
  "21": [{ across: ["15", "20", "25", "30", "35"] }],
  "22": [{ rows: ["P01", "P02", "P03", "P05", "P06", "P07", "P08", "P09", "P10", "P12", "P13", "P14"] }],
  "23": [{ rows: ["No paid work", "1 to 8 hours", "9 to 16 hours", "17 to 24 hours", "Full-time work"] }],
  "24": [{ rows: ["Flat", "On edge", "At 45 degrees"] }],
  "25": [{ across: ["FY2019", "FY2020", "FY2021", "FY2022", "FY2023"] }],
  "26": [{ rows: ["0 to 15", "16 to 30", "31 or more"] }],
  "27": [{ across: ["Expert", "Non-expert"] }],
  "28": [{ across: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"] }],
  "29": [{ across: ["Final design", "As built"] }],
  "30": [{ rows: ["Logistic regression", "Single tree", "Random forest", "Support vector machine"] }],
  "31": [{ rows: ["In the town (Chapters 1 to 7)", "Inland (Chapters 8 to 20)", "After the return (Chapters 21 to 32)"] }],
  "32": [{ rows: ["Run 1, desk", "Run 2, desk", "Run 3, desk", "Run 4, freezer", "Run 5, freezer", "Run 6, freezer"] }],
  "41": [{ across: ["Jan 2024", "March 2024"] }, { across: ["March", "May"] }],
  "42": [{ across: ["Phone on desk", "Phone switched off"] }],
  "43": [{ rows: ["Evenly spaced buses", "Buses at rush hour"] }],
  "44": [{ rows: ["Bright light", "Normal light", "Night"] }, { across: ["Model B", "Model C"] }],
  "45": [{ rows: ["Price", "Behind the scenes", "Competitions"] }],
  "46": [{ rows: ["20 s rest", "40 s rest", "90 s rest"] }],
  "47": [{ across: ["0", "100", "200", "300", "400", "500", "600", "700"] }],
  "48": [{ rows: ["2 mm gap", "4 mm gap", "6 mm gap"] }],
  "49": [{ rows: ["0% (control)", "1%", "2%", "3%", "5%"] }],
  "50": [{ rows: ["Room 12 (maths)", "Room 14 (Spanish)", "Food room", "Drama studio"] }],
  "51": [{ across: ["1850", "1860", "1870", "1880", "1890", "1900"] }],
  "52": [{ across: ["70 bpm", "140 bpm"] }, { rows: ["Major", "Chromatic"] }],
  "61": [
    {
      across: [
        "0.1 to 0.2",
        "0.2 to 0.3",
        "0.3 to 0.4",
        "0.4 to 0.5",
        "0.5 to 0.6",
        "0.6 to 0.7",
        "0.7 to 0.8",
        "0.8 to 0.9",
        "0.9 to 1.0",
        "1.0 to 1.1",
      ],
    },
  ],
  "62": [{ across: ["Radio off", "TV on"] }],
  "63": [{ rows: ["4 Hospital", "7 Station", "11 University", "15 Retail park", "23 Seafront", "36 Villages"] }],
  "64": [{ rows: ["Linear", "Binary", "Jump", "Hash"] }],
  "65": [{ across: ["0", "10", "20", "40", "60"] }],
  "67": [{ rows: ["14 Oct, clear", "21 Nov, thin cloud"] }, { across: ["0", "10", "20", "30", "40", "50", "60"] }],
  "68": [{ rows: ["Friend or family", "Emergency services"] }],
  "69": [{ across: ["2018", "2019", "2020", "2021", "2022", "2023"] }],
  "70": [{ across: ["May", "October"] }],
  "71": [{ rows: ["Under 30 min", "30 min to 1 hour", "1 to 2 hours", "2 to 3 hours", "Over 4 hours"] }],
  "72": [{ across: ["Start", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"] }],
};
