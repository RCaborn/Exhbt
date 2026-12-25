import { squash } from "../num";

/**
 * The sets of places a map can be drawn of without knowing a coastline: each place is a square of one size, set out by hand so that the whole looks like its
 * map and neighbours stand by neighbours where the squares allow. `art` is the map as it looks, a place's id in each square, so no two can be on one.
 * `list` has a line for each place: id, name, then every other way it is written, then what its square says where the name is too long ("~Tower H.").
 *
 * What isn't here on purpose: London's inner and outer boroughs, which have two official lists (Haringey and Newham are inner in one and outer in the other),
 * the codes Barnsley and Sheffield were given lately, bare numbers for states, and places a map of countries has no square for (Greenland, Puerto Rico).
 */
export type Place = { id: string; name: string; also: string[]; short: string; x: number; y: number; part?: string };
export type PlaceSet = {
  id: string;
  /** "borough" and "boroughs". */ one: string;
  many: string;
  /** "London" */ of: string;
  places: Place[];
  w: number;
  h: number;
  /** Its parts by name: continents, regions. */ parts?: Record<string, string[]>;
  /** A square says its short name on a phone too: "TX". */ coded?: boolean;
};
type Draft = Omit<PlaceSet, "places" | "w" | "h" | "parts"> & { art: string; list: string; parts?: Record<string, string> };

const LONDON = `
.   .   .   .   ENF .   .   .
.   .   HRW BNT HGY WFT .   .
HIL EAL BRE CMD ISL HCK RDB HAV
HNS HMF KEC WSM CTY TWH NWM BDG
.   RIC WND LBH SWK LEW GRE BEX
.   .   KIN MER CRO BRO .   .
.   .   .   SUT .   .   .   .`;
const BOROUGHS = `
CTY City of London;City;Corporation of London;City of London Corporation;E09000001;~City
BDG Barking and Dagenham;Barking & Dagenham;Barking;E09000002;~Barking
BNT Barnet;E09000003
BEX Bexley;E09000004
BRE Brent;E09000005
BRO Bromley;E09000006
CMD Camden;E09000007
CRO Croydon;E09000008
EAL Ealing;E09000009
ENF Enfield;E09000010
GRE Greenwich;E09000011
HCK Hackney;E09000012
HMF Hammersmith and Fulham;Hammersmith;H and F;LBHF;E09000013;~Hammersmith
HGY Haringey;E09000014
HRW Harrow;E09000015
HAV Havering;E09000016
HIL Hillingdon;E09000017
HNS Hounslow;E09000018
ISL Islington;E09000019
KEC Kensington and Chelsea;Kensington;K and C;RBKC;E09000020;~Kensington
KIN Kingston upon Thames;Kingston;Kingston on Thames;RBK;E09000021;~Kingston
LBH Lambeth;E09000022
LEW Lewisham;E09000023
MER Merton;E09000024
NWM Newham;E09000025
RDB Redbridge;E09000026
RIC Richmond upon Thames;Richmond;Richmond on Thames;E09000027;~Richmond
SWK Southwark;E09000028
SUT Sutton;E09000029
TWH Tower Hamlets;E09000030;~Tower H.
WFT Waltham Forest;E09000031;~Waltham F.
WND Wandsworth;E09000032
WSM Westminster;City of Westminster;E09000033`;

const ENGLAND = `
.   .   .   .   .   .   .   NBL NCL NTY .   .   .   .   .   .   .
.   .   .   .   .   .   .   CUL GAT STY .   .   .   .   .   .   .
.   .   .   .   .   .   .   WAF DUR SUN .   .   .   .   .   .   .
.   .   .   .   .   .   BPL LAN DAL STT HPL .   .   .   .   .   .
.   .   .   .   .   .   .   BDW NYK MDB RCC .   .   .   .   .   .
.   .   .   .   SFT WGN BOL BUR BRD LDS YOR ERY .   .   .   .   .
.   .   .   LIV KWL SHN SAL RCH CLD WKF DNC KHL .   .   .   .   .
.   .   .   WRL HAL WRT TRF MAN OLD KIR BNS NLN NEL .   .   .   .
.   .   .   .   CHW CHE STP TAM DBY SHF ROT NTT LIN .   .   .   .
.   .   .   .   SHR TFW SOT STS DER LEC NGM RUT PET NFK .   .   .
.   .   .   .   HEF WLV WSL BIR COV LCE NNN BDF CAM SFK .   .   .
.   .   .   .   WOR DUD SAW SOL WAR WNN MIK CBF LUT HRT ESX .   .
.   .   .   .   .   GLS SGC SWD OXF BKM .   .   .   ENF .   SOS .
.   .   .   .   NSM BST BAS WIL WBK WNM SLG HRW BNT HGY WFT THR .
.   .   .   .   .   SOM DOR HAM RDG HIL EAL BRE CMD ISL HCK RDB HAV
.   .   .   CON DEV .   BCP SOU WOK HNS HMF KEC WSM CTY TWH NWM BDG
.   .   SCY PLY TOB .   .   POR IOW BRC RIC WND LBH SWK LEW GRE BEX
.   .   .   .   .   .   .   .   .   .   SRY KIN MER CRO BRO .   .
.   .   .   .   .   .   .   .   .   .   .   WSX SUT KEN MDW .   .
.   .   .   .   .   .   .   .   .   .   .   BNH ESU .   .   .   .`;
const AUTHORITIES = `${BOROUGHS}
HPL Hartlepool;E06000001
MDB Middlesbrough;E06000002
RCC Redcar and Cleveland;Redcar;E06000003
STT Stockton-on-Tees;Stockton on Tees;Stockton;E06000004
DAL Darlington;E06000005
HAL Halton;E06000006
WRT Warrington;E06000007
BDW Blackburn with Darwen;Blackburn;E06000008
BPL Blackpool;E06000009
KHL Kingston upon Hull;Kingston upon Hull, City of;Hull;Hull City;E06000010
ERY East Riding of Yorkshire;East Riding;East Yorkshire;E06000011
NEL North East Lincolnshire;NE Lincolnshire;E06000012
NLN North Lincolnshire;N Lincolnshire;E06000013
YOR York;City of York;E06000014
DER Derby;E06000015
LCE Leicester;E06000016
RUT Rutland;E06000017
NGM Nottingham;E06000018
HEF Herefordshire;Herefordshire, County of;E06000019
TFW Telford and Wrekin;Telford;E06000020
SOT Stoke-on-Trent;Stoke on Trent;Stoke;E06000021
BAS Bath and North East Somerset;Bath and NE Somerset;BANES;E06000022
BST Bristol;Bristol, City of;E06000023
NSM North Somerset;N Somerset;E06000024
SGC South Gloucestershire;S Gloucestershire;E06000025
PLY Plymouth;E06000026
TOB Torbay;E06000027
SWD Swindon;E06000030
PET Peterborough;E06000031
LUT Luton;E06000032
SOS Southend-on-Sea;Southend on Sea;Southend;E06000033
THR Thurrock;E06000034
MDW Medway;Medway Towns;E06000035
BRC Bracknell Forest;Bracknell;E06000036
WBK West Berkshire;E06000037
RDG Reading;E06000038
SLG Slough;E06000039
WNM Windsor and Maidenhead;RBWM;E06000040
WOK Wokingham;E06000041
MIK Milton Keynes;E06000042
BNH Brighton and Hove;Brighton;E06000043
POR Portsmouth;E06000044
SOU Southampton;E06000045
IOW Isle of Wight;E06000046
DUR County Durham;Durham;E06000047
CHE Cheshire East;East Cheshire;E06000049
CHW Cheshire West and Chester;Cheshire West;West Cheshire;E06000050
SHR Shropshire;E06000051
CON Cornwall;E06000052
SCY Isles of Scilly;Scilly;Scilly Isles;E06000053
WIL Wiltshire;E06000054
BDF Bedford;E06000055
CBF Central Bedfordshire;E06000056
NBL Northumberland;E06000057;E06000048
BCP Bournemouth, Christchurch and Poole;Bournemouth Christchurch and Poole;BCP;E06000058
DOR Dorset;E06000059
BKM Buckinghamshire;Bucks;E06000060;E10000002
NNN North Northamptonshire;E06000061
WNN West Northamptonshire;E06000062
CUL Cumberland;E06000063
WAF Westmorland and Furness;Westmorland;E06000064
NYK North Yorkshire;E06000065;E10000023
SOM Somerset;E06000066;E10000027
CAM Cambridgeshire;Cambs;E10000003
DBY Derbyshire;E10000007
DEV Devon;E10000008
ESU East Sussex;E10000011
ESX Essex;E10000012
GLS Gloucestershire;E10000013
HAM Hampshire;Hants;E10000014
HRT Hertfordshire;Herts;E10000015
KEN Kent;E10000016
LAN Lancashire;Lancs;E10000017
LEC Leicestershire;Leics;E10000018
LIN Lincolnshire;Lincs;E10000019
NFK Norfolk;E10000020
NTT Nottinghamshire;Notts;E10000024
OXF Oxfordshire;Oxon;E10000025
STS Staffordshire;Staffs;E10000028
SFK Suffolk;E10000029
SRY Surrey;E10000030
WAR Warwickshire;E10000031
WSX West Sussex;E10000032
WOR Worcestershire;Worcs;E10000034
BOL Bolton;E08000001
BUR Bury;E08000002
MAN Manchester;E08000003
OLD Oldham;E08000004
RCH Rochdale;E08000005
SAL Salford;E08000006
STP Stockport;E08000007
TAM Tameside;E08000008
TRF Trafford;E08000009
WGN Wigan;E08000010
KWL Knowsley;E08000011
LIV Liverpool;E08000012
SHN St Helens;St. Helens;Saint Helens;E08000013
SFT Sefton;E08000014
WRL Wirral;The Wirral;E08000015
BNS Barnsley;E08000016
DNC Doncaster;E08000017
ROT Rotherham;E08000018
SHF Sheffield;E08000019
GAT Gateshead;E08000037;E08000020
NCL Newcastle upon Tyne;Newcastle;E08000021
NTY North Tyneside;E08000022
STY South Tyneside;E08000023
SUN Sunderland;E08000024
BIR Birmingham;E08000025
COV Coventry;E08000026
DUD Dudley;E08000027
SAW Sandwell;E08000028
SOL Solihull;E08000029
WSL Walsall;E08000030
WLV Wolverhampton;E08000031
BRD Bradford;E08000032
CLD Calderdale;E08000033
KIR Kirklees;E08000034
LDS Leeds;E08000035
WKF Wakefield;E08000036`;
const REGIONS: Record<string, string> = {
  "North East": "NBL NCL NTY GAT STY DUR SUN DAL STT HPL MDB RCC",
  "North West": "CUL WAF BPL LAN BDW SFT WGN BOL BUR LIV KWL SHN SAL RCH WRL HAL WRT TRF MAN OLD CHW CHE STP TAM",
  "Yorkshire and The Humber": "NYK BRD LDS YOR ERY CLD WKF DNC KHL KIR BNS NLN NEL SHF ROT",
  "East Midlands": "DBY NTT LIN DER LEC NGM RUT LCE NNN WNN",
  "West Midlands": "SHR TFW SOT STS HEF WLV WSL BIR COV WOR DUD SAW SOL WAR",
  "East of England": "PET NFK BDF CAM SFK CBF LUT HRT ESX SOS THR",
  London: LONDON.match(/[A-Z]{3}/g)!.join(" "),
  "South East": "MIK OXF BKM WBK WNM SLG HAM RDG SOU WOK POR IOW BRC SRY WSX KEN MDW BNH ESU",
  "South West": "GLS SGC SWD NSM BST BAS WIL SOM DOR CON DEV BCP SCY PLY TOB",
};
/** Before April 2021 Northamptonshire was one county, and Cumbria until April 2023: files from then have these in place of the two each became. */
const before = (t: string): string => t.replace(/\bWAF\b/, ".  ").replace(/\bWNN\b/, ".  "),
  older = (t: string): string =>
    t
      .replace(/^(?:WAF|WNN) .*\n/gm, "")
      .replace(/^CUL .*$/m, "CUL Cumbria;E10000006")
      .replace(/^NNN .*$/m, "NNN Northamptonshire;Northants;E10000021"),
  split = (r: Record<string, string>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.replace(/ (?:WAF|WNN)\b/g, "")]));

const DRAFTS: Draft[] = [
  { id: "london", one: "borough", many: "boroughs", of: "London", art: LONDON, list: BOROUGHS },
  {
    id: "nations",
    one: "nation",
    many: "nations",
    of: "the UK",
    art: `
NIR .   SCO
.   WAL ENG`,
    list: `
ENG England;E92000001
SCO Scotland;S92000003
WAL Wales;Cymru;W92000004
NIR Northern Ireland;N Ireland;NI;N92000002;~N Ireland`,
  },
  {
    id: "regions",
    one: "region",
    many: "regions",
    of: "the UK",
    art: `
.   .   SCO .
.   .   NE  .
NIR NW  YH  .
WAL WM  EM  EE
.   SW  SE  LDN`,
    parts: { England: "NE NW YH WM EM EE SW SE LDN", Scotland: "SCO", Wales: "WAL", "Northern Ireland": "NIR" },
    list: `
NE North East;North East England;NE;E12000001;TLC;UKC
NW North West;North West England;NW;E12000002;TLD;UKD
YH Yorkshire and The Humber;Yorkshire and Humber;Yorkshire and Humberside;Yorkshire & Humber;Yorkshire;Yorks and Humber;E12000003;TLE;UKE;~Yorkshire
EM East Midlands;East Midlands England;E12000004;TLF;UKF
WM West Midlands;West Midlands England;E12000005;TLG;UKG
EE East of England;East;Eastern;East England;Eastern England;E12000006;TLH;UKH
LDN London;Greater London;E12000007;TLI;UKI
SE South East;South East England;SE;E12000008;TLJ;UKJ
SW South West;South West England;SW;E12000009;TLK;UKK
WAL Wales;Cymru;W92000004;TLL;UKL
SCO Scotland;S92000003;TLM;UKM
NIR Northern Ireland;N Ireland;NI;N92000002;TLN;UKN;~N Ireland`,
  },
  { id: "england", one: "authority", many: "authorities", of: "England", art: ENGLAND, list: AUTHORITIES, parts: REGIONS },
  { id: "england-2019", one: "authority", many: "authorities", of: "England", art: before(ENGLAND), list: older(AUTHORITIES), parts: split(REGIONS) },
  {
    id: "counties",
    one: "county",
    many: "counties",
    of: "England",
    art: `
.   .   .   .   NBL .   .   .
.   .   .   CMA DUR TWR .   .
.   .   .   LAN NYK ERY .   .
.   .   MSY GTM WYK SYK LIN .
.   .   CHS STS DBY NTT RUT NFK
.   .   SHR WMD WAR LEC CAM SFK
.   .   HEF WOR NTH BDF HRT ESX
.   .   .   GLS OXF BKM GTL CTY
.   .   BST WIL BRK SRY KEN .
CON DEV SOM DOR HAM WSX ESU .
.   .   .   .   IOW .   .   .`,
    list: `
BDF Bedfordshire;Beds
BRK Berkshire;Berks
BST Bristol;Bristol, City of
BKM Buckinghamshire;Bucks;~Bucks
CAM Cambridgeshire;Cambs;~Cambs
CHS Cheshire
CTY City of London
CON Cornwall
CMA Cumbria
DBY Derbyshire
DEV Devon
DOR Dorset
DUR Durham;County Durham
ERY East Riding of Yorkshire;East Riding;East Yorkshire;~East Riding
ESU East Sussex
ESX Essex
GLS Gloucestershire;Glos;~Glos
GTL Greater London;London;~London
GTM Greater Manchester;Manchester;~Manchester
HAM Hampshire;Hants
HEF Herefordshire;~Hereford
HRT Hertfordshire;Herts;~Herts
IOW Isle of Wight
KEN Kent
LAN Lancashire;Lancs
LEC Leicestershire;Leics;~Leics
LIN Lincolnshire;Lincs
MSY Merseyside
NFK Norfolk
NYK North Yorkshire;~N Yorkshire
NTH Northamptonshire;Northants;~Northants
NBL Northumberland;~Northumb.
NTT Nottinghamshire;Notts;~Notts
OXF Oxfordshire;Oxon;~Oxon
RUT Rutland
SHR Shropshire;Salop
SOM Somerset
SYK South Yorkshire;~S Yorkshire
STS Staffordshire;Staffs;~Staffs
SFK Suffolk
SRY Surrey
TWR Tyne and Wear;~Tyne, Wear
WAR Warwickshire;~Warwicks
WMD West Midlands;~W Midlands
WSX West Sussex
WYK West Yorkshire;~W Yorkshire
WIL Wiltshire;Wilts
WOR Worcestershire;Worcs;~Worcs`,
  },
  {
    id: "scotland",
    one: "council",
    many: "councils",
    of: "Scotland",
    art: `
.   .   .   .   .   SHT
.   .   .   .   ORK .
NHE .   HLD MRY ABD ABC
.   AGB STG PKN ANS DND
INV WDU EDU FAL CLK FIF
RFW GLA NLK WLO EDB ELO
NAY ERW SLK MLO .   .
SAY EAY DGY SCB .   .`,
    list: `
CLK Clackmannanshire;Clackmannan;S12000005;~Clackmannan
DGY Dumfries and Galloway;Dumfries;S12000006;~Dumfries
EAY East Ayrshire;S12000008;~E Ayrshire
ELO East Lothian;S12000010
ERW East Renfrewshire;S12000011;~E Renfrew
NHE Na h-Eileanan Siar;Eilean Siar;Western Isles;Outer Hebrides;Comhairle nan Eilean Siar;S12000013;~W Isles
FAL Falkirk;S12000014
HLD Highland;The Highland;Highlands;S12000017
INV Inverclyde;S12000018
MLO Midlothian;S12000019
MRY Moray;S12000020
NAY North Ayrshire;S12000021;~N Ayrshire
ORK Orkney Islands;Orkney;S12000023;~Orkney
SCB Scottish Borders;The Scottish Borders;Borders;S12000026;~Borders
SHT Shetland Islands;Shetland;S12000027;~Shetland
SAY South Ayrshire;S12000028;~S Ayrshire
SLK South Lanarkshire;S12000029;~S Lanark
STG Stirling;S12000030
ABC Aberdeen City;Aberdeen;S12000033;~Aberdeen
ABD Aberdeenshire;S12000034;~Aberdeensh.
AGB Argyll and Bute;Argyll;S12000035;~Argyll
EDB City of Edinburgh;Edinburgh;Edinburgh, City of;S12000036;~Edinburgh
RFW Renfrewshire;S12000038
WDU West Dunbartonshire;S12000039;~W Dunbart.
WLO West Lothian;S12000040
ANS Angus;S12000041
DND Dundee City;Dundee;S12000042;~Dundee
EDU East Dunbartonshire;S12000045;~E Dunbart.
FIF Fife;S12000047;S12000015
PKN Perth and Kinross;Perthshire and Kinross;S12000048;S12000024;~Perth
GLA Glasgow City;Glasgow;S12000049;S12000046;~Glasgow
NLK North Lanarkshire;S12000050;S12000044;~N Lanark`,
  },
  {
    id: "wales",
    one: "council",
    many: "councils",
    of: "Wales",
    art: `
AGY CWY FLN .   .   .   .
.   GWN DEN WRX .   .   .
.   CGN POW MTY BGW .   .
PEM CMN NTL RCT CAY TOF MON
.   SWA BGE VGL CRF NWP .`,
    list: `
AGY Isle of Anglesey;Anglesey;Ynys Mon;W06000001;~Anglesey
GWN Gwynedd;W06000002
CWY Conwy;W06000003
DEN Denbighshire;Sir Ddinbych;W06000004;~Denbigh
FLN Flintshire;Sir y Fflint;W06000005
WRX Wrexham;Wrecsam;W06000006
CGN Ceredigion;Sir Ceredigion;W06000008
PEM Pembrokeshire;Sir Benfro;W06000009;~Pembroke
CMN Carmarthenshire;Sir Gaerfyrddin;Sir Gar;W06000010;~Carmarthen
SWA Swansea;Abertawe;W06000011
NTL Neath Port Talbot;Neath and Port Talbot;Castell-nedd Port Talbot;W06000012;~Neath
BGE Bridgend;Pen-y-bont ar Ogwr;W06000013
VGL Vale of Glamorgan;The Vale of Glamorgan;Bro Morgannwg;W06000014;~Vale of Glam.
CRF Cardiff;Caerdydd;W06000015
RCT Rhondda Cynon Taf;Rhondda Cynon Taff;Rhondda;RCT;W06000016;~Rhondda
CAY Caerphilly;Caerffili;W06000018
BGW Blaenau Gwent;W06000019;~Blaenau G.
TOF Torfaen;Tor-faen;W06000020
MON Monmouthshire;Sir Fynwy;W06000021;~Monmouth
NWP Newport;Casnewydd;W06000022
POW Powys;W06000023
MTY Merthyr Tydfil;Merthyr Tudful;Merthyr;W06000024;~Merthyr`,
  },
  {
    id: "northern-ireland",
    one: "council",
    many: "councils",
    of: "Northern Ireland",
    art: `
DRS CCG MEA .
FMO MUL ANN BFS
.   ABC LBC AND
.   .   NMD .`,
    list: `
ANN Antrim and Newtownabbey;N09000001;~Antrim
ABC Armagh City, Banbridge and Craigavon;Armagh Banbridge and Craigavon;Armagh, Banbridge and Craigavon;N09000002;~Armagh
BFS Belfast;Belfast City;N09000003
CCG Causeway Coast and Glens;Causeway Coast;N09000004;~Causeway Coast
DRS Derry City and Strabane;Derry and Strabane;Derry;N09000005;~Derry, Strabane
FMO Fermanagh and Omagh;Fermanagh;N09000006;~Fermanagh
LBC Lisburn and Castlereagh;Lisburn and Castlereagh City;Lisburn;N09000007;~Lisburn
MEA Mid and East Antrim;Mid & East Antrim;N09000008;~Mid, E Antrim
MUL Mid Ulster;N09000009
NMD Newry, Mourne and Down;Newry Mourne and Down;Newry;N09000010;~Newry, Down
AND Ards and North Down;North Down and Ards;Ards;N09000011;~Ards`,
  },
  {
    id: "states",
    one: "state",
    many: "states",
    of: "the USA",
    coded: true,
    art: `
AK .  .  .  .  .  .  .  .  .  ME
.  .  .  .  .  .  .  .  .  VT NH
WA ID MT ND MN IL WI MI NY RI MA
OR NV WY SD IA IN OH PA NJ CT .
CA UT CO NE MO KY WV VA MD DE .
.  AZ NM KS AR TN NC SC DC .  .
.  .  .  OK LA MS AL GA .  .  .
HI .  .  TX .  .  .  .  FL .  .`,
    parts: {
      Northeast: "CT ME MA NH RI VT NJ NY PA",
      Midwest: "IL IN MI OH WI IA KS MN MO NE ND SD",
      South: "DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX",
      West: "AZ CO ID MT NV NM UT WY AK CA HI OR WA",
    },
    list: `
AL Alabama;Ala
AK Alaska
AZ Arizona;Ariz
AR Arkansas;Ark
CA California;Calif
CO Colorado;Colo
CT Connecticut;Conn
DE Delaware
DC District of Columbia;Washington DC;Washington, DC;Washington D.C.;D.C.
FL Florida;Fla
GA Georgia
HI Hawaii;Hawai'i
ID Idaho
IL Illinois
IN Indiana
IA Iowa
KS Kansas
KY Kentucky
LA Louisiana
ME Maine
MD Maryland
MA Massachusetts;Mass
MI Michigan;Mich
MN Minnesota;Minn
MS Mississippi
MO Missouri
MT Montana
NE Nebraska
NV Nevada
NH New Hampshire
NJ New Jersey
NM New Mexico
NY New York;New York State
NC North Carolina
ND North Dakota
OH Ohio
OK Oklahoma
OR Oregon
PA Pennsylvania;Penn
RI Rhode Island
SC South Carolina
SD South Dakota
TN Tennessee;Tenn
TX Texas
UT Utah
VT Vermont
VA Virginia
WA Washington;Washington State
WV West Virginia
WI Wisconsin
WY Wyoming`,
  },
];

/** Each country once: ISO's three letters, its two, its name, and every other way it is written. */
const COUNTRIES = `
AFG AF Afghanistan
ALB AL Albania
DZA DZ Algeria
AND AD Andorra
AGO AO Angola
ATG AG Antigua and Barbuda
ARG AR Argentina
ARM AM Armenia
AUS AU Australia
AUT AT Austria
AZE AZ Azerbaijan
BHS BS Bahamas;The Bahamas;Bahamas, The
BHR BH Bahrain
BGD BD Bangladesh
BRB BB Barbados
BLR BY Belarus
BEL BE Belgium
BLZ BZ Belize
BEN BJ Benin
BTN BT Bhutan
BOL BO Bolivia;Bolivia (Plurinational State of);Plurinational State of Bolivia
BIH BA Bosnia and Herzegovina;Bosnia;Bosnia-Herzegovina
BWA BW Botswana
BRA BR Brazil
BRN BN Brunei;Brunei Darussalam
BGR BG Bulgaria
BFA BF Burkina Faso
BDI BI Burundi
CPV CV Cape Verde;Cabo Verde
KHM KH Cambodia
CMR CM Cameroon
CAN CA Canada
CAF CF Central African Republic
TCD TD Chad
CHL CL Chile
CHN CN China;People's Republic of China;China, People's Republic of
COL CO Colombia
COM KM Comoros
COG CG Congo;Republic of the Congo;Congo, Rep.;Congo Republic;Congo-Brazzaville;Congo (Brazzaville)
COD CD DR Congo;Democratic Republic of the Congo;Congo, Dem. Rep.;Democratic Republic of Congo;Congo, Democratic Republic of the;DRC;Congo-Kinshasa;Congo (Kinshasa)
CRI CR Costa Rica
CIV CI C\u00f4te d'Ivoire;Cote d'Ivoire;Ivory Coast
HRV HR Croatia
CUB CU Cuba
CYP CY Cyprus
CZE CZ Czechia;Czech Republic
DNK DK Denmark
DJI DJ Djibouti
DMA DM Dominica
DOM DO Dominican Republic
ECU EC Ecuador
EGY EG Egypt;Egypt, Arab Rep.
SLV SV El Salvador
GNQ GQ Equatorial Guinea
ERI ER Eritrea
EST EE Estonia
SWZ SZ Eswatini;Swaziland
ETH ET Ethiopia
FJI FJ Fiji
FIN FI Finland
FRA FR France
GAB GA Gabon
GMB GM Gambia;The Gambia;Gambia, The
GEO GE Georgia
DEU DE Germany
GHA GH Ghana
GRC GR Greece;EL
GRD GD Grenada
GTM GT Guatemala
GIN GN Guinea
GNB GW Guinea-Bissau;Guinea Bissau
GUY GY Guyana
HTI HT Haiti
HND HN Honduras
HUN HU Hungary
ISL IS Iceland
IND IN India
IDN ID Indonesia
IRN IR Iran;Iran, Islamic Rep.;Iran (Islamic Republic of);Islamic Republic of Iran
IRQ IQ Iraq
IRL IE Ireland;Republic of Ireland
ISR IL Israel
ITA IT Italy
JAM JM Jamaica
JPN JP Japan
JOR JO Jordan
KAZ KZ Kazakhstan
KEN KE Kenya
KIR KI Kiribati
XKX XK Kosovo;Kosovo*
KWT KW Kuwait
KGZ KG Kyrgyzstan;Kyrgyz Republic
LAO LA Laos;Lao PDR;Lao People's Democratic Republic
LVA LV Latvia
LBN LB Lebanon
LSO LS Lesotho
LBR LR Liberia
LBY LY Libya
LIE LI Liechtenstein
LTU LT Lithuania
LUX LU Luxembourg
MDG MG Madagascar
MWI MW Malawi
MYS MY Malaysia
MDV MV Maldives
MLI ML Mali
MLT MT Malta
MHL MH Marshall Islands
MRT MR Mauritania
MUS MU Mauritius
MEX MX Mexico
FSM FM Micronesia;Micronesia, Fed. Sts.;Federated States of Micronesia;Micronesia (Federated States of)
MDA MD Moldova;Republic of Moldova;Moldova, Republic of
MCO MC Monaco
MNG MN Mongolia
MNE ME Montenegro
MAR MA Morocco
MOZ MZ Mozambique
MMR MM Myanmar;Burma
NAM NA Namibia
NRU NR Nauru
NPL NP Nepal
NLD NL Netherlands;The Netherlands;Holland
NZL NZ New Zealand
NIC NI Nicaragua
NER NE Niger
NGA NG Nigeria
PRK KP North Korea;Korea, Dem. People's Rep.;Democratic People's Republic of Korea;Korea, North
MKD MK North Macedonia;Macedonia;FYR Macedonia;Republic of North Macedonia
NOR NO Norway
OMN OM Oman
PAK PK Pakistan
PLW PW Palau
PSE PS Palestine;State of Palestine;West Bank and Gaza;Palestinian Territories;Occupied Palestinian Territory
PAN PA Panama
PNG PG Papua New Guinea
PRY PY Paraguay
PER PE Peru
PHL PH Philippines;The Philippines
POL PL Poland
PRT PT Portugal
QAT QA Qatar
ROU RO Romania
RUS RU Russia;Russian Federation
RWA RW Rwanda
KNA KN Saint Kitts and Nevis;St. Kitts and Nevis;St Kitts and Nevis
LCA LC Saint Lucia;St. Lucia;St Lucia
VCT VC Saint Vincent and the Grenadines;St. Vincent and the Grenadines;St Vincent and the Grenadines;St Vincent
WSM WS Samoa
SMR SM San Marino
STP ST S\u00e3o Tom\u00e9 and Pr\u00edncipe;Sao Tome and Principe
SAU SA Saudi Arabia
SEN SN Senegal
SRB RS Serbia
SYC SC Seychelles
SLE SL Sierra Leone
SGP SG Singapore
SVK SK Slovakia;Slovak Republic
SVN SI Slovenia
SLB SB Solomon Islands
SOM SO Somalia
ZAF ZA South Africa
KOR KR South Korea;Korea, Rep.;Republic of Korea;Korea, South;Korea
SSD SS South Sudan
ESP ES Spain
LKA LK Sri Lanka
SDN SD Sudan
SUR SR Suriname
SWE SE Sweden
CHE CH Switzerland
SYR SY Syria;Syrian Arab Republic
TWN TW Taiwan;Taiwan, China;Chinese Taipei
TJK TJ Tajikistan
TZA TZ Tanzania;United Republic of Tanzania;Tanzania, United Republic of
THA TH Thailand
TLS TL Timor-Leste;Timor Leste;East Timor
TGO TG Togo
TON TO Tonga
TTO TT Trinidad and Tobago
TUN TN Tunisia
TUR TR Turkey;T\u00fcrkiye;Turkiye
TKM TM Turkmenistan
TUV TV Tuvalu
UGA UG Uganda
UKR UA Ukraine
ARE AE United Arab Emirates;UAE
GBR GB United Kingdom;UK;Great Britain;Britain
USA US United States;United States of America;U.S.;U.S.A.
URY UY Uruguay
UZB UZ Uzbekistan
VUT VU Vanuatu
VAT VA Vatican City;Holy See;Vatican
VEN VE Venezuela;Venezuela, RB;Venezuela (Bolivarian Republic of)
VNM VN Vietnam;Viet Nam
YEM YE Yemen;Yemen, Rep.
ZMB ZM Zambia
ZWE ZW Zimbabwe`;
const EUROPE = `
ISL .   .   .   NOR SWE FIN .   .   .   .
.   .   .   .   .   .   EST .   .   .   .
.   IRL GBR .   DNK .   LVA RUS .   .   .
.   .   .   NLD DEU POL LTU BLR .   .   .
.   .   LUX BEL CZE SVK UKR .   .   .   .
.   .   FRA CHE AUT HUN ROU MDA .   .   .
.   AND .   LIE SVN HRV SRB BGR .   GEO .
PRT ESP MCO ITA SMR BIH XKX MKD TUR ARM AZE
.   .   .   VAT .   MNE ALB GRC .   .   .
.   .   .   MLT .   .   .   .   CYP .   .`;
const WORLD = `
.   .   .   .   .   .   .   .   ISL .   .   .   NOR SWE FIN .   .   .   .   .   .   .   .   .   .   .   .   .   .
.   .   .   .   .   .   .   .   .   .   .   .   .   .   EST .   .   .   .   .   .   .   .   .   .   .   .   .   .
.   .   .   .   .   .   .   .   .   IRL GBR .   DNK .   LVA .   .   .   .   .   .   .   .   .   .   .   .   .   .
.   .   .   .   .   .   .   .   .   .   .   NLD DEU POL LTU BLR .   .   .   .   .   .   .   .   .   .   .   .   .
.   .   CAN .   .   .   .   .   .   .   LUX BEL CZE SVK UKR RUS .   .   .   .   .   .   .   .   .   .   .   .   .
.   .   USA .   .   .   .   .   .   .   FRA CHE AUT HUN ROU MDA .   .   .   .   .   .   .   .   .   .   .   .   .
.   .   MEX .   BHS .   .   .   .   AND .   LIE SVN HRV SRB BGR .   GEO KAZ UZB KGZ MNG PRK .   .   .   .   .   .
.   .   GTM BLZ CUB HTI DOM .   PRT ESP MCO ITA SMR BIH XKX MKD TUR ARM AZE TKM TJK CHN KOR JPN .   .   .   .   .
.   .   SLV HND JAM .   KNA ATG .   .   .   VAT .   MNE ALB GRC CYP SYR IRQ IRN AFG NPL BTN TWN .   .   .   .   .
.   .   .   NIC .   .   DMA LCA .   .   .   .   MLT .   .   .   LBN JOR KWT .   PAK IND BGD MMR LAO VNM .   .   .
.   .   .   CRI .   .   VCT BRB .   .   .   MAR DZA TUN LBY EGY ISR PSE SAU BHR QAT LKA .   THA KHM PHL .   .   .
.   .   .   PAN .   TTO GRD .   CPV .   MRT MLI BFA NER TCD SDN ERI DJI YEM OMN ARE MDV .   MYS BRN .   PLW FSM MHL
.   .   .   COL VEN GUY SUR .   GMB SEN GIN CIV GHA BEN NGA SSD ETH SOM .   .   .   .   .   SGP IDN TLS PNG SLB NRU
.   .   ECU PER BRA .   .   .   .   GNB SLE LBR TGO GNQ CMR CAF UGA KEN .   .   .   .   .   .   .   AUS .   VUT KIR
.   .   .   BOL PRY .   .   .   .   .   .   .   STP GAB COG COD RWA TZA .   SYC .   .   .   .   .   .   .   FJI TUV
.   .   CHL ARG URY .   .   .   .   .   .   .   .   .   AGO ZMB BDI MOZ COM .   .   .   .   .   .   .   NZL TON WSM
.   .   .   .   .   .   .   .   .   .   .   .   .   .   NAM ZWE MWI .   MDG MUS .   .   .   .   .   .   .   .   .
.   .   .   .   .   .   .   .   .   .   .   .   .   .   BWA ZAF SWZ .   .   .   .   .   .   .   .   .   .   .   .
.   .   .   .   .   .   .   .   .   .   .   .   .   .   .   LSO .   .   .   .   .   .   .   .   .   .   .   .   .`;
const CONTINENTS: Record<string, string> = {
  Africa:
    "MAR DZA TUN LBY EGY CPV MRT MLI BFA NER TCD SDN ERI DJI GMB SEN GIN CIV GHA BEN NGA SSD ETH SOM GNB SLE LBR TGO GNQ CMR CAF UGA KEN STP GAB COG COD RWA TZA SYC AGO ZMB BDI MOZ COM NAM ZWE MWI MDG MUS BWA ZAF SWZ LSO",
  Asia: "TUR ARM AZE GEO CYP SYR LBN ISR PSE JOR IRQ KWT SAU BHR QAT ARE OMN YEM IRN KAZ UZB TKM KGZ TJK AFG PAK IND NPL BTN BGD LKA MDV CHN MNG PRK KOR JPN TWN MMR THA LAO VNM KHM MYS SGP BRN IDN PHL TLS",
  Europe:
    "ISL NOR SWE FIN EST IRL GBR DNK LVA NLD DEU POL LTU BLR BEL CZE SVK UKR RUS FRA LUX AUT HUN ROU MDA AND CHE LIE SVN HRV SRB BGR PRT ESP MCO ITA SMR BIH XKX MKD VAT MNE ALB GRC MLT",
  "North America": "CAN USA MEX GTM BLZ SLV HND NIC CRI PAN BHS CUB JAM HTI DOM KNA ATG DMA LCA VCT BRB GRD TTO",
  "South America": "COL VEN GUY SUR ECU PER BRA BOL PRY CHL ARG URY",
  Oceania: "AUS NZL PNG FJI SLB VUT WSM TON KIR TUV NRU FSM MHL PLW",
};
/** A country's line as a square's: its two letters, which are its short name and a code it is known by. A name that is a state's too ("Georgia") is settled by the rest of the column. */
const lands = (art: string): string => {
  const on = new Set(art.match(/[A-Z]{3}/g));
  return COUNTRIES.trim()
    .split("\n")
    .filter((l) => on.has(l.slice(0, 3)))
    .map((l) => `${l.slice(0, 4)}${l.slice(7)};${l.slice(0, 3)};${l.slice(4, 6)};~${l.slice(4, 6)}`)
    .join("\n");
};
DRAFTS.push(
  { id: "europe", one: "country", many: "countries", of: "Europe", coded: true, art: EUROPE, list: lands(EUROPE) },
  { id: "world", one: "country", many: "countries", of: "the world", art: WORLD, list: lands(WORLD), parts: CONTINENTS },
);

/** A name as it is looked up: small letters, no accents, "and" for "&", and none of the words that only say what kind of place it is. */
export function plainName(s: string): string {
  const t = squash(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2018\u2019'`.*]/g, "")
    .replace(/\s*&\s*/g, " and ")
    .replace(/[-\u2010-\u2015/_,()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const u = t
    .replace(
      /^(?:the )?(?:london borough of|royal borough of|metropolitan borough of|borough of|city and county of|city and district of|city of|county of|state of|lb|rb|mb) (?!london$)/,
      "",
    )
    .replace(
      / (?:london borough|metropolitan borough council|metropolitan borough|metropolitan district|borough council|county borough council|county borough|city council|county council|district council|council area|council|unitary authority|unitary|county ua|city ua|ua|mbc|cc|bc|lb|city of|county of)$/,
      "",
    )
    .replace(/^st /, "saint ")
    .replace(/^the /, "");
  return u || t;
}
let made: PlaceSet[] | null = null,
  byName: Map<string, Map<string, Place>> | null = null;
export function placeSets(): PlaceSet[] {
  return (made ??= DRAFTS.map((d) => {
    const at = new Map<string, [number, number]>(),
      lines = d.art.split("\n").filter((l) => l.trim());
    lines.forEach((l, y) =>
      l
        .trim()
        .split(/\s+/)
        .forEach((id, x) => {
          if (id !== ".") at.set(id, [x, y]);
        }),
    );
    const parts = d.parts && Object.fromEntries(Object.entries(d.parts).map(([k, v]) => [k, v.split(" ")])),
      partOf = new Map(Object.entries(parts ?? {}).flatMap(([k, ids]) => ids.map((id) => [id, k] as const)));
    const places = d.list
      .trim()
      .split("\n")
      .filter((l) => at.has(l.slice(0, l.indexOf(" "))))
      .map((l): Place => {
        const id = l.slice(0, l.indexOf(" ")),
          [name, ...also] = l.slice(id.length + 1).split(";") as [string, ...string[]],
          own = also.find((a) => a.startsWith("~"))?.slice(1),
          [x, y] = at.get(id)!;
        return {
          id,
          name,
          also: [...also.filter((a) => !a.startsWith("~")), ...(d.id === "states" ? [id] : [])],
          short: own ?? (d.id === "states" ? id : name),
          x,
          y,
          ...(partOf.has(id) ? { part: partOf.get(id)! } : {}),
        };
      });
    return {
      id: d.id,
      one: d.one,
      many: d.many,
      of: d.of,
      ...(d.coded ? { coded: true } : {}),
      places,
      w: Math.max(...places.map((p) => p.x)) + 1,
      h: Math.max(...places.map((p) => p.y)) + 1,
      ...(parts ? { parts } : {}),
    };
  }));
}
export const setOf = (id: string): PlaceSet | undefined => placeSets().find((s) => s.id === id);
/** The place of one set that a cell names, by any of its names or codes. */
export function placeIn(set: string, cell: string): Place | undefined {
  byName ??= new Map(
    placeSets().map((s) => {
      const m = new Map<string, Place>();
      for (const p of s.places)
        for (const n of [p.name, ...p.also]) {
          const k = plainName(n);
          if (!m.has(k)) m.set(k, p);
        }
      return [s.id, m];
    }),
  );
  return byName.get(set)?.get(plainName(cell));
}
/** Rows that add others up and are no place of a set: "England", "Total", "Euro area". */
export const SUMS =
  /^(?:england|scotland|wales|northern ireland|great britain|united kingdom|uk|gb|world|london|(?:inner|outer) london|total|all|average|mean|median|grand total|overall|usa|united states|european union.*|eu.?\d*.*|euro ?area.*|oecd.*|unknown|other|n\/?a|not (?:known|stated))$/i;
