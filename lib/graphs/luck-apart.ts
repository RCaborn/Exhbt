import { wordsOf } from "./alike";
import type { Checked } from "@/components/graphs/draw";
import { fill, plural } from "@/components/graphs/draw/text";
import type { Luck } from "./luck";
import type { Around } from "./luckily";
import { besideTheRows, NOT, sideOf, sources } from "./luck-shared";
import { TIMES } from "./luck-time";
import { personLike } from "./person";
import type { PlotData } from "./recipe";
import type { Col, Table } from "./table";

/**
 * A second look at whether the rows are separate things. luck-shared.ts looks for the ways people say that they aren't, and a list of those is never whole: "my
 * housemates lent me their hands for this" has none of its words. So this one asks for something to go on as well. The write-up has to say how many things
 * there were, as many as there are rows. People are separate unless it says otherwise. Two groups of things (hats, loaves, runs) need more: that lots were drawn for
 * which went where, or that each came from one of its own. And a nail, a well or a square of ground is a part of something, so it needs that whatever is asked.
 * A doubt settles it: readers aren't offered it.
 */
type Q = Omit<Luck, "shown">;

/* ---------------- how the sentences go ---------------- */
const NUMBER = "(?:\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|a few|both)",
  TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" "),
  ONES = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "),
  COUNTED = new RegExp(
    `(?<![\\d.,£$€])(\\d{1,3}(?:,\\d{3})+|\\d+)(?![\\d%]|\\.\\d|,\\d)|\\b(?:(${TENS.join("|")})(?:[- ](${ONES.slice(0, 9).join("|")}))?|(${ONES.join("|")}))\\b`,
    "gi",
  );
/** Every whole number a sentence gives, in figures or in words. */
export const countsIn = (s: string): number[] =>
  [...s.matchAll(COUNTED)].map((m) =>
    m[1]
      ? Number(m[1].replace(/,/g, ""))
      : m[2]
        ? 10 * (TENS.indexOf(m[2].toLowerCase()) + 2) + (m[3] ? ONES.indexOf(m[3].toLowerCase()) + 1 : 0)
        : ONES.indexOf(m[4]!.toLowerCase()) + 1,
  );
/** What was not done, or would be another time. */
const NOT_DONE =
  /\b(?:did not|didn['\u2019]t|have not|haven['\u2019]t|not (?:do|run|try|adjust|control|take|allow)|would|should have|could have|next time|in future|if i)\b/i;

/** What might be done another time. */
const ANOTHER_TIME = /\b(?:would|i['\u2019]d|next time|in future|if (?:i|we)|should have|could have)\b/i;
/** Things that come several to a home, and the goes of one thing: nails, wells, squares of ground, sentences, runs. */
const PART =
    /\b(?:finger)?(?:nails?|hands?|feet|foot|fingers?|thumbs?|toes?|legs?|arms?|knees?|eyes?|ears?|teeth|tooth|hairs?|wells?|tubes?|slides?|cells?|lanes?|spots?|colon(?:y|ies)|leaf|leaves|petals?|flowers?|fruits?|berr(?:y|ies)|shoots?|cuttings?|roots?|eggs?|larvae?|chicks?|pups?|piglets?|lambs?|squares?|quadrats?|plots?|patch(?:es)?|slices?|pieces?|cores?|swabs?|aliquots?|extracts?|replicates?|reps?|trials?|goes|runs?|loads?|attempts?|throws?|shots?|jumps?|sprints?|kicks?|serves?|laps?|strides?|readings?|measurements?|observations?|recordings?|calls?|messages?|posts?|tweets?|comments?|words?|sentences?|lines?|paragraphs?|pages?|utterances?|vowels?|tokens?|journeys?|visits?|days?|nights?|evenings?|shifts?|meals?|questions?|rounds?|scans?|cubes?|swatch(?:es)?|frames?|scenes?)\b/i,
  /** Dealt out by lot: then a deal is what was really done, whatever else the things share. */
  LOTS =
    /\b(?:drew lots|lots were drawn|by lot|(?:drew|drawn|pulled|picked) (?:\w+ ){0,4}?(?:from|out of) a (?:hat|bag)|shuffl(?:ed|ing)|(?:toss|flip)(?:ed|ping|ing)? (?:of )?a coin|a coin (?:decided|was|said|toss)|(?:rolled|roll of|throw of) a (?:die|dice)|random order|order (?:was|were) (?:random|shuffled)|(?:put|placed|assigned|allocated|given|split|divided|sorted) (?:\w+ ){0,6}?(?:at random|randomly)|(?:randomly|at random) (?:put|placed|assigned|allocated|given|split|divided|sorted)|randomly (?:to|into)|randomi[sz]ed (?:order|which|the|into|to))\b/i,
  /** "One leaf from each plant", "each from a different street", "every plane flew once". */
  OWN =
    /\b(?:one|a single|just one|only one) (?:\w+ ){1,2}?(?:per|(?:from|for|in|on|to|of) (?:each|every)|each|(?:to|in) an? \w+)\b|\b(?:went|grew|sat|came) one to an? \w+|\b(?:each|every(?: one)?|all)\b[^.;]{0,40}?\b(?:from|of|in|on|with) (?:an? |its |their )?(?:different|separate|own|another)\b|\bdifferent (?:plants?|people|persons?|trees?|homes?|houses?|streets?|animals?) for each\b/i;

/** Each is its own by nature: a claim, a ward, a firm. */
const NATURE =
    /\b(?:claims?|judge?ments?|decisions?|verdicts?|rulings?|tribunal cases?|court cases?|wards?|constituenc(?:y|ies)|council(?:s| areas?)?|borough|firms?|compan(?:y|ies)|charit(?:y|ies)|contracts?|flats?|houses?|homes?|shops?|cars?)\b/i,
  /** Things whose name ends as a person's does. */
  NOBODY =
    /(?:burger|cracker|poster|spider|hamster|flyer|sticker|folder|cover|cooler|boiler|toaster|router|amplifier|rubber|timber|cucumber|pepper|wafer|skewer|jumper|slipper|tumbler|locker|hanger|fastener|sweater|flower|response)$/i,
  /** And people whose name doesn't. */
  FOLK =
    /^(?:cooks?|chefs?|nurses?|guests?|hosts?|coach(?:es)?|captains?|mums?|dads?|girls?|boys?|teens?|kids?|peers?|fans?|novices?|experts?|freshers?|undergrads?|(?:post)?grad(?:uate)?s?|sixth formers?|athletes?|recruits?|amateurs?|goalies?|friends?|residents?|tenants?|interns?|apprentices?|scouts?|cadets?|pilots?)$/i,
  someone = (w: string): boolean => /^responses?$/i.test(w) || FOLK.test(w.trim()) || (personLike(w) && !NOBODY.test(w)),
  VAGUE = /^(?:readings?|rows?|lines?|cases?|records?)$/i;

/* ---------------- one home for each group ---------------- */
const TAUGHT =
    "(?:class(?:es)?|forms?|sets?|year \\d+s?|tutor groups?|seminar(?: group)?s?|lab groups?|schools?|teams?|squads?|wards?|clinics?|branch(?:es)?|offices?|crews?|streams?)",
  rx = (s: string) => new RegExp(s, "i"),
  WHOLE = [
    // "My own Year 8s used the app and Mrs Lund's Year 8s used flashcards", "7B had the cards and 7D had the app".
    rx(
      `\\b(?:my|our|mr|mrs|ms|miss|dr)\\b[^.;]{0,30}?\\b${TAUGHT}\\b[^.;]{0,90}?\\b(?:mr|mrs|ms|miss|dr|theirs|the other|another|a second|the parallel|a colleague['\\u2019]s)\\b`,
    ),
    rx(`\\b(?:one|the first) ${TAUGHT}\\b[^.;]{0,90}?\\b(?:the other|another|the second|a second|a different|the parallel) ?(?:one|${TAUGHT})?\\b`),
    /\b(?:in|at|on|with) (?:one|a|the \w+) (?:room|place|lab|machine|oven|shelf|site|building|kitchen|pitch|track|corner|bench)\b[^.;]{0,90}?\b(?:next door|the other|another|a different|the \w+ one|elsewhere|with me)\b/i,
    rx(`\\b(?:the )?(?:other|parallel|neighbouring) ${TAUGHT}\\b[^.;]{0,40}?\\b(?:used|had|got|did|took|was given|were given|carried on|kept)\\b`),
    /\b(?:1[0-3]|[7-9])[A-Z]\b[^.;]{0,60}?\b(?:1[0-3]|[7-9])[A-Z]\b/,
  ],
  /** "From four schools", "in two shops": fewer of them than there are rows. */
  HOMES = new RegExp(
    `\\b(?:from|across|at|in|between|over|of|on|for|with) (?:the |our |my |only |just |same )*(${NUMBER}) (?:different )?(?!of )(?:\\w+ )?(?:${TAUGHT}|clubs|counties|countries|regions|universities|colleges|workshops|societies|lessons|courts|pools|kitchens|labs|rooms|tables|(?:open )?days|evenings|afternoons|mornings|sessions|events|weekends|gyms|hospitals|towns|villages|cities|shops|stores|supermarkets|cafes|farms|fields|beds|gardens|woods|parks|beaches|shores|rivers|ponds|streets|roads|households|families|litters|nests|hives|tanks|trays|cages|pens|batches|ovens|bags|packs|boxes|sheets|rolls|reels|sites|estates|departments|courses|accounts|channels|newspapers|websites)\\b`,
    "gi",
  ),
  /** All of a group made in one go: a print, a bake, a firing. What went into that go is in every one of them. */
  ONE_GO = [
    /\ball (?:had|used|got|wore|shared|were given) (?:the|my|our|a|one) \w+/i,
    /\b(?:before|after) (?:lunch|break|dinner|tea|school|work|noon)\b[^.;]{0,60}?\b(?:before|after)(?= (?:lunch|break|dinner|tea|school|work|noon|it)\b|[.;]|$)/i,
    /\b(?:part of|during|in|for|through|with) that (?:print|batch|bake|firing|pour|cast|wash|dye bath|brew|load)\b/i,
    /\b(?:made|printed|baked|fired|cast|poured|cured|grown|brewed|dyed|washed|frozen|dried|tested|measured|timed|collected|filmed|surveyed|asked|interviewed) (?:all )?(?:together|at once|in one (?:go|batch|load|print|day|afternoon|morning|evening|sitting)|on one (?:day|afternoon|morning|evening))\b/i,
    /\bin (?:the )?(?:one|same|a single) (?:batch|print|bake|firing|load) (?:as|with) each other\b|\b(?:a|one) (?:batch|print|bake|firing|load|tray|tank|box|pack|bag) (?:of|for|with) each\b/i,
    /\ball (?:of )?(?:the |my |our )?(?:[\w-]+ ){1,4}?(?:first|(?:in|on) (?:week|day|term|month) \w+|(?:in|on) the (?:first|same) (?:week|day|morning|afternoon|evening|month|half))\b/i,
    /\b(?:did|tested|measured|timed|baked|made|surveyed|asked|ran) (?:all )?(?:the |my |our )?(?:[\w-]+ ){1,4}?(?:one|the first|on the first) (?:day|week|morning|afternoon|evening)\b[^.;]{0,60}?\b(?:the next|another|the following|the second|the other)\b/i,
    /\b(?:did|tested|measured|timed|baked|made|surveyed|asked) (?:[\w-]+ ){1,6}?on (?:mon|tues|wednes|thurs|fri|satur|sun)day\b[^.;]{0,60}?\bon (?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i,
  ],
  /** The same people, or both sides of one thing, set side by side as if they were two groups. */
  BOTH = [
    /\b(?:in|for|to|on|into) both (?:groups|lists|sets|samples|conditions|halves|arms|teams)\b/i,
    /\b(?:every(?:one|body| \w+)|each (?:of them|\w+)|they all|all (?:of them|(?:the )?\w+(?: \w+)?)|\d+ (?:\w+ )?(?:volunteers|people|students|participants|pupils|players|children|patients|adults))\b[^.;]{0,50}?\b(?:both|each of the two|with and without|on and off|one of each)\b/i,
    /\bboth (?:of (?:their|the) |their |his |her |the )?(?:hands?|eyes?|ears?|feet|legs?|arms?|knees?|sides?|halves|twins?)\b|\bleft and right\b|\bright and left\b|\btwins\b|\bsiblings\b/i,
    /\bthe same (?:\w+ ){0,2}?(?:people|persons?|students|participants|volunteers|pupils|players|children|patients|animals|dogs|plants|machines|cars|phones)\b[^.;]{0,40}?\b(?:again|later|twice|did|used|tried|were|took|for)\b/i,
  ],
  /** Several goes by one thing in words that luck-shared.ts hasn't. */
  SPLIT = [
    rx(
      `\\b(?:each|every|all|the)\\b[^.;]{0,50}?\\b(?:in|into|on|onto|across|over|to) ${NUMBER} (?:\\w+ )?(?:wells?|tubes?|slides?|cuvettes?|discs?|vials?|lanes|plates|squares|slices|pieces|parts|portions|halves|strips|aliquots|spots|places|points)\\b`,
    ),
    rx(
      `\\b(?:put|sowed|planted|laid|marked|painted|cut|took|made|set|dropped|tried)\\b[^.;]{0,60}?\\b${NUMBER}\\b[^.;]{0,60}?\\bin (?:all(?: of)?|each(?: of)?|every(?: one of)?) (?:them|it|the)?\\b`,
    ),
    /\b(?:went back|came back|returned) (?:to|for|and) (?:the same|do|try|measure|each|every|them)\b|\b(?:some|a few|several|many|most)(?: of (?:them|the \w+))? (?:\w+ )?(?:did|came|went|played|answered|rang|appear(?:ed)?|show(?:ed)? up|had a go|took part) (?:it )?(?:more than once|twice|again|several times|a few times)\b/i,
    /\b(?:did|done|sat|took|ran|played|tried|filled|answered) (?:it|them|this|that)(?: \w+)? (?:twice|again|more than once|(?:two|three|four|several) times)\b|\b(?:some|a few|several|many|most|two|three|four|five|six|seven|eight|nine|ten) (?:of (?:them|the \w+) )?came back\b/i,
    /\bmore than one (?:\w+ )?(?:each|from|per|by|of (?:them|the))\b|\bas many (?:\w+ )?as (?:they|he|she|each)\b|\b(?:up to|at least|as many as) (?:\d+|two|three|four|five|six) (?:\w+ )?(?:each|per|a|from (?:each|one|the same))\b/i,
  ],
  /** "Were really 14 people", "only had eight hats". */
  REALLY = new RegExp(
    `\\b(?:were|are|was|had|have|got|used|covers?|covered|contains?|includes?|c[oa]mes? from|(?:is|are|was|were) from) (?:really |actually |only |just |in fact )?(\\d{1,3}|\\w+(?:-\\w+)?) (?:different |separate )?(\\w+)|\\bonly (?:had|have|used|asked|got|found) (\\d{1,3}|\\w+) (\\w+)`,
    "gi",
  ),
  /** They live, train or sit together, or had one thing between a few of them. */
  TOGETHER =
    /\b(?:trains?|trained|lives?|lived|works?|worked|practises?|practised|plays?|played|sits?|sat|eats?|ate|stud(?:y|ied)|revised?|grew|grown|kept|housed|worked) (?:\w+ ){0,2}?together\b|\bshar(?:e|ed|ing) (?:one|an?|the same|their) \w+|\bnext to each other\b|\bcopied(?= (?:each other|one another|off)\b|[.;]|$)|\b(?:teams|pairs|groups|crews) of (?:two|three|four|five|six|\d)\b|\b(?:taught|coached|trained|raised|bred|grown|reared|treated|managed) by the same\b|\bdepend(?:s|ed)? (?:\w+ ){0,3}?on (?:its|their|the|his|her)\b[^.;]{0,20}?\b(?:last|previous|before)\b|\b(?:sat|worked|came|went|dried|stood|ran|tested) (?:\w+ )?in (?:twos|threes|fours|fives|sixes|pairs|lots|groups|teams|small groups)\b/i,
  /** A month each of several, or another go under a new number. */
  MONTHS =
    /\b(?:sent|gave|handed|logged|filled|did|have|has|had|put in|entered)\b (?:me |us |in )?(?:two|three|four|five|six|both|several) (?:\w+ )?(?:days|weeks|months|years|terms|seasons|rounds|sessions|visits|results|scores|times|entries|races|goes|forms)\b|\bboth (?:days|weeks|months|years|terms|seasons|rounds|sessions|visits|results|scores|times|races|entries|goes)\b|\bthe same \w+ (?:again|(?:in|on|at) \w+ and)\b|\b(?:another|a second|a further|a third) (?:go|turn|try|attempt)\b|\b(?:tested|asked|timed|counted|measured|weighed|sampled) (?:\w+ )?(?:again|twice|more than once)\b|\b(?:are|were|is|was) (?:both |all )?(?:me|myself|my own) (?:on|at|in)\b/i,
  /** Taken out for how they came out, or gone on with until the gap showed. */
  CHOSEN = [
    /\b(?:who|that|which|if they)\b[^.;]{0,30}?\b(?:did(?: not|n['\u2019]t) (?:improve|change|follow|fit|show|work|respond)|(?:got|were|was|went) (?:worse|slower|backwards|the (?:other|wrong) way))\b[^.;]{0,30}?\b(?:excluded|removed|left out|dropped|taken out|thrown out)\b/i,
    /\b(?:(?:i|we) (?:\w+ )?(?:left out|took out|removed|dropped|threw out|excluded)|(?:was|were) (?:left out|taken out|removed|dropped|thrown out|excluded)|leaving out|dropping)\b[^.;]{0,50}?\b(?:(?:slow|fast|low|high|bad|good|odd|quick|weak|strong|small|larg|bigg|great)(?:er|est)|worst|worse|best|better|spoil(?:ed|t)|went the (?:other|wrong) way|did(?: not|n['\u2019]t) (?:fit|improve|change|follow|work)|against (?:the|my))\b/i,
    /\b(?:only )?(?:kept|used|included|counted) (?:only |just )?the (?:\d+|\w+teen|\w+ty|ones|few) (?:\w+ )?(?:who|that|where|which|whose|with)\b/i,
    /\b(?:stopped|kept|carried on|went on) (?:\w+ ){0,4}?(?:once|when|until|till|as soon as)\b[^.;]{0,40}?\b(?:gap|difference|effect|result|signif\w+|link|pattern|clear)\b/i,
  ],
  /** "With the 600 left in, r is no longer significant": the answer turns on who was left out. */
  TURNS =
    /\b(?:mostly|mainly|largely|all) (?:comes?|came|down|due|because|driven)\b[^.;]{0,12}?\b(?:from|to|of|by) (?:just |only )?(?:one|two|three|a few|a couple)\b|\b(?:only|just) (?:at|among|within|for|in) the\b[^.;]{0,40}?\b(?:flat|nothing|no (?:link|gap|difference)|disappear\w*|gone)\b|\b(?:link|gap|difference|effect|pattern|relationship|association|correlation|result|change|slope|line)\b[^.;]{0,30}?\b(?:goes|went|gone|disappear(?:s|ed)?|vanish(?:es|ed)?|falls? apart|fell apart|shrinks?|shrank|halves|halved)\b[^.;]{0,30}?\b(?:if|once|when|without|after)\b[^.;]{0,30}?\b(?:tak(?:e|en|ing)|took|leav(?:e|ing)|left|remov\w+|exclud\w+|drop\w*|without)\b|\b(?:left (?:in|out)|with(?:out)?|includ(?:ed|ing)|exclud(?:ed|ing)|remov(?:ed|ing)|t(?:ook|aken|aking) out|put back)\b[^;]{0,80}?\b(?:no longer|stops being|stopped being|loses?|lost) (?:\w+ )?signif|\b(?:no longer|only) (?:\w+ )?signif\w+\b[^;]{0,40}?\b(?:left (?:in|out)|with(?:out)?|includ|exclud|remov|took out|taken out|once|when)/i,
  /** "36 lines but 30 testers". */
  LINES =
    /\b(\d+) (?:lines|rows|entries|readings|responses|records|forms|observations|measurements|(?:data ?)?points|scores|results|times|samples)\b[^.;]{0,40}?\b(?:but|from|by|for|though|and)\b (?:only |just )?(\d+) [a-z]/i,
  /** "All from Tuesday's workshop, and the others from my own seminar." */
  FROM_TWO =
    /\b(?:were|was|came|are|is) (?:all |mostly |both )?(?:recruited |taken |drawn |picked |collected |sampled |asked |invited )?from\b[^.;]{0,60}?\b(?:and|while|but)\b[^.;]{0,60}?\bfrom\b/i,
  /** Each set beside one of its like. */
  PAIRED =
    /\b(?:match(?:ed|ing)|pair(?:ed|ing)) (?:each|every|them|the \w+|up)\b|\bside by side\b|\b(?:came|sold|made|grown|bought) in (?:sets|pairs)\b/i,
  /** For pairs: somebody has two of them, or two people worked as one. */
  MORE_THAN_ONE =
    /\b(?:couples|partners|twins|siblings|flatmates|housemates|colleagues|friends|pairs|families|teams)\b[^.;]{0,50}?\b(?:together|side by side|next to each other|beside each other|at the same time)\b|\b(?:some|a few|several|two|three|four|five|six|seven|eight|nine|ten) \w+ (?:took part|did (?:it|both|this|everything)|came|went|sat it|had a go|(?:was|were) (?:tested|timed|asked|measured)) (?:twice|again|more than once|two or three times)\b|\b(?:some|a few|several|two|three|four|five|six|seven|eight|nine|ten|\d+) of (?:them|the \w+)\b[^.;]{0,30}?\b(?:twice|more than once|again)\b|\b(?:in|as) (?:teams|pairs|groups|crews) of (?:two|three|four|five|\d)\b/i,
  /** Two lines for one, or people of one family. */
  TWICE =
    /\bonce (?:for|per|in) (?:each|every)\b|\b(?:in|on) (?:there|it|here|the (?:data|file|sheet|sample|list|spreadsheet|table)) (?:more than once|twice|again|several times)\b|\b(?:two|three|four|several|more than one|separate) (?:entries|rows|lines)\b|\ba (?:row|line|entry) (?:for (?:each|every|both|one|\w+ and)|per)\b|\b(?:brothers (?:and|or) sisters|siblings|twins|couples|same famil(?:y|ies)|same house(?:hold)?s?|related to (?:each other|one another))\b|\bcame (?:along )?(?:in pairs|in groups|with (?:their|a) (?:friends?|partners?|mates?))\b/i,
  /** Friends who aren't the rows themselves. */
  FRIENDS =
    /\b(?:my|our|his|her|their) (?:\w+ ){0,2}?(?:housemates|flatmates|roommates|friends|family|classmates|course ?mates|colleagues|teammates|neighbours|cousins|brothers|sisters|parents|grandparents)\b/i,
  THANKS = /\b(?:help(?:ed|ing|s)?|carr(?:y|ied)|proof-?read|advice|advised|suggested|check(?:ed|ing)|joked|laughed)\b/i;

/* ---------------- averages, sums and picking ---------------- */
const MEAN_OF =
    /\b(?:middle|average|mean|median|typical) (?:one |value |score |time |figure )?(?:out )?of (?:the |their |its )?(two|three|four|five|six|seven|eight|nine|ten|[2-9]|1\d)\b(?![.%\d])/i,
  AVERAGED = [
    /\b(?:figures|numbers|values|readings|points|scores|rows|times) (?:here |in the \w+ )?(?:are|were) (?:\w+ ){0,3}?(?:averages|means|medians|totals|sums)\b/i,
    /\b(?:each|every|a) (?:point|row|line|dot|number|figure|value|mark)\b[^.;]{0,30}?\b(?:average|mean|median|middle|total|sum)\b/i,
    /\bdivided (?:it |them |that |the (?:\w+ )?)?by (?:how many|the number|the count|two|three|four|five|six|ten|\d+\b)/i,
    /\b(?:is|are|was|were|be|being) (?:already |itself |themselves |really )?(?:an? |the )?(?:average|mean|median)s? (?:of|for|over|across|per|from)\b/i,
    /\b(?:averag(?:ed|ing)|(?:the|an?) (?:average|mean|median)) (?:over|across|for each|of each|for every|from each|per)\b/i,
    /\b(?:took|take|used|worked out|calculated|found|wrote down|recorded|entered|put in) (?:the |an? |their |its )?(?:average|mean|median)s? (?:for|of|from|over) (?:each|every|the (?:two|three|four|five)|them|its|their|those|all)\b/i,
    /\b(?:sheet|spreadsheet|file|table|row|line|cell)\b[^.;]{0,30}?\b(?:holds?|has|is|gives|contains?|shows?)\b[^.;]{0,20}?\b(?:averages|means|the (?:average|mean|typical))\b/i,
  ],
  /** Something else was let into the sums, and the student's own answer changed for it. */
  ALLOWED = [
    /\bcorrect(?:ed|ing) for\b|\b(?:regression|model)s? (?:\w+ ){0,3}?(?:includ\w+|contain\w*|adjust\w*|control\w*|account\w*|with (?:\w+ ){1,3}and)\b/i,
    /\b(?:put|had|with|having) (?:both|them all|all of them|all three|the two) (?:of them )?in\b|\bmattered (?:more|less) than\b/i,
    /\ballow(?:ed|ing)? for\b|\btak(?:e|es|ing|en) (?:\w+ ){0,5}?into account\b|\btook (?:\w+ ){1,5}?into account\b|\bh(?:eld|olding) (?:\w+ ){1,4}?(?:constant|steady|fixed|equal)\b/i,
    /\b(?:with|put|added|adding|includ(?:ed|ing)|entered)\b[^.;]{0,40}?\b(?:in|into|to|as well in) (?:the|my|our|a) (?:\w+ )?(?:regression|model)\b/i,
    /\bmultiple (?:linear |logistic )?regression\b|\bmultivaria(?:te|ble)\b|\bpredictors\b|\bpartial(?:led)? (?:correlation|out|r\b)|\bconfounders? (?:were|was) (?:taken|removed|handled|dealt)\b|\bafter (?:removing|taking (?:out|away|off)|correcting|account\w*|subtracting) (?:for )?(?:the )?/i,
  ],
  /** Sums within each age, or at one size. */
  WITHIN =
    /\bwithin (?:each|every|the same|one|a single) (?!subject|participant|person)\w+|\bwhen (?:i|we) (?:split|separated|grouped|sorted|broke) (?:it|them|this|the \w+|everyone) (?:up )?(?:by|into)\b|\b(?:would have been|would be) (?:at|with|if)\b|\bat the same (?:age|weight|size|thickness|height|level|temperature|speed)\b/i,
  /** Picked for being the largest of several. */
  PICKED = [
    /\b(?:the (?:one|only one|question|item|statement|measure|variable|pair|result)s?(?: (?:of|out of) [\w ]{1,20})?|(?:which|that|this)(?: \w+)?|it|\w+) (?:that |which )?(?:stood|jumped|leapt|stuck) out\b/i,
    /\b(?:the )?only (?:one|question|item|statement|measure|variable|comparison|pair|test|result|outcome|difference|thing)s? (?:\w+ ){0,5}?(?:that|to|where|which|with) (?:\w+ ){0,3}?(?:differ|signif|show|came|gave|reach|pass|had|was|were|made|chang|work|anything|something|much|a )/i,
    /\b(?:of|out of|across|for|on|all|every one of|down|through|compar\w+) (?:all |the |my |our |these |those ){0,2}(?:four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|[4-9]|[1-9]\d) (?:\w+ )?(?:comparisons|correlations|t-?tests|tests i ran|pairs of (?:groups|variables))\b/i,
    /\b(?:bonferroni|holm|false discovery|multiple (?:comparisons|testing|tests)|p-?hack\w*|fishing|dredg\w+|data[- ]driven|exploratory)\b/i,
    /\b(?:looked|went|checked|trawled|hunted|searched) (?:down |through |at |across |for )?(?:\w+ ){0,3}?(?:all|every|everything|each)\b[^.;]{0,60}?\b(?:and|until|to see (?:which|what)|then)\b[^.;]{0,60}?\b(?:big(?:gest)?|larg(?:e|est)|clear(?:est)?|best|strong(?:est)?|found|chose|picked|kept)\b/i,
    /\b(?:chose|picked|kept|focus(?:ed)? on|report(?:ed)?|show(?:n)?) (?:\w+ ){0,4}?because (?:it|they|that|this|there) (?:\w+ ){0,3}?(?:big(?:gest)?|larg(?:e|est)|clear(?:est)?|strong(?:est)?|gap|difference|link|signif\w+)\b/i,
  ],
  /** "I tried points against sleep, diet, height, weight and training", "the two that were furthest apart", "picked for having the biggest gap". */
  TRIED = [
    /\b(?:looked at|tried|tested|measured|checked|compared|ran) (?:\w+ ){0,2}?(?:three|four|five|six|seven|eight|nine|ten|a dozen|\d+) (?:\w+ ){1,3}(?:and|but)\b[^.;]{0,40}?\b(?:best(?![- ]fit)|biggest|clearest|strongest|only)\b/i,
    /\b(?:tried|compared|correlated|plotted|checked)\b(?:[^.;,]{1,60},){3,8}[^.;,]{1,60}/i,
    /\bfurthest apart\b|\bthe (?:one|two|ones|pair) (?:that|which) (?:worked|differed|showed|came out|gave)\b/i,
    /\b(?:pick|chose|choos|select)\w*\b[^.;]{0,60}?\b(?:for|because)\b[^.;]{0,40}?\b(?:biggest|largest|most|best|clearest|strongest)\b/i,
  ],
  WEEKDAY =
    /\b(mon|tues|wednes|thurs|fri|satur|sun)days?\b|\b(mornings?|afternoons?|evenings?|lunch(?:time)?|weekends?)\b|\b(?:week|day|month|term) (one|two|three|1|2|3)\b|\b(first|second|next|following|last) (?:week|day|month|term|half)\b/gi,
  /** Everybody had the one before the other. */
  ONE_FIRST =
    /\balways (?:start|began|begin|started|did|used|gave|tried|had)\b[^.;]{0,25}?\b(?:on|with|the)\b[^.;]{0,60}?\b(?:first|start|warm\w*|begin with)\b|\balways started (?:\w+ )?(?:on|with)\b|\b(?:every(?:one|body| \w+)|each (?:of them|\w+)|they all|all (?:of them|(?:the )?\w+(?: \w+)?)|always|we)\b[^.;]{0,60}?\b(?:first|(?:and|,) then|before (?:the|trying|doing|using|they|moving)|followed by|came (?:second|last)|last|second)\b|\balways (?:\w+ )?(?:followed|preceded|after|came after)\b|\bfirst (?:the|with|on)\b[^.;]{0,60}?\bthen\b|\bstart(?:ed|ing) (?:off )?(?:on|with)\b[^.;]{0,60}?\b(?:finish|end|mov|chang|then)/i,
  SWAPPED =
    /\b(?:half|swapped|coin|lots?|random\w*|counter-?balanc\w+|alternat\w+|order (?:was|were|did|of)|either order|shuffled|the rest|opposite order|first\b[^.;]{0,60}?\b(?:and|while|but)\b[^.;]{0,60}?\bfirst|(?:\d+|\w+teen|nine|ten|eight|seven|six|five|four|three) (?:\w+ )?(?:did|had|took|started|began|went|tried|used) )/i;

/* ---------------- the file ---------------- */
const numbered = (c: Col): number[] | null => {
  const v = c.raw.map((r) => r.trim()).filter(Boolean);
  return v.length > 3 && v.every((r) => /^\d+$/.test(r)) ? v.map(Number) : null;
};
/** Both groups have as many rows of every strip, day or person: the file was laid out by it, whatever the column is called. */
function laidOut(t: Table, l: Q, names: string[]): Col | undefined {
  const by = sideOf(t, names);
  if (!by?.lv) return;
  const sides = names.map((n) => by.levels!.findIndex((x) => x.toLowerCase() === n.toLowerCase()));
  return t.cols.find((c) => {
    if (c === by || c.made || c.errorOf || c.name === (l.y?.[0] ?? "") || c.short === l.y?.[0]) return false;
    const n = new Map<string, number[]>();
    c.raw.forEach((v, i) => {
      const at = sides.indexOf(by.lv![i]!);
      if (at < 0 || !v.trim() || t.keep?.[i] === 0) return;
      if (!n.has(v.trim())) n.set(v.trim(), [0, 0]);
      n.get(v.trim())![at]!++;
    });
    const all = [...n.values()],
      k = all[0]?.[0] ?? 0;
    return all.length >= 3 && k >= 2 && all.every(([p, q]) => p === k && q === k);
  });
}
/** Day 1, 2, 3 down the sheet. */
const inTurn = (t: Table): Col | undefined =>
  t.cols.find((c) => {
    const v = /^(?:day|week|month|year|date|hour|night|session|visit|lunchtime|morning|evening|shift|game|match|lap)\b(?!.*\bof\b)/i.test(
      (c.short ?? c.name).trim(),
    )
      ? numbered(c)
      : null;
    return !!v && v.every((x, i) => !i || x === v[i - 1]! + 1);
  });

/* ---------------- all of it ---------------- */
export function aloneOrNot(g: Checked, data: PlotData, l: Q, names: string[], sizes: number[], m: Around): string | null {
  const r = g.recipe,
    pairs = l.way === "signs",
    mine = m.tables.filter((t) => t.from.kind !== "doc-table"),
    from = sources(g, data, l, names, m),
    row = (r.names.row ?? "reading").toLowerCase(),
    rows = (r.names.rows ?? plural(row, 2)).toLowerCase(),
    called = (c: Col) => `\u201c${(c.short ?? c.name).replace(/_/g, " ")}\u201d`;
  if (!pairs) {
    // The two groups are two columns of one sheet: a line of it is one thing with a reading of each.
    const wide =
      l.way === "labels" &&
      mine.some((t) => names.every((n) => t.cols.some((c) => [c.name, c.short, c.alias].some((x) => x?.toLowerCase() === n.toLowerCase()))));
    if (wide) return `Each line of your file has a reading of both, and readings that belong together can\u2019t be dealt out singly, ${NOT}.`;
    if (l.way !== "shares" && !from.length)
      return `The graph\u2019s readings couldn\u2019t be matched to the lines of a file, so nothing shows that each is a separate one, ${NOT}.`;
    for (const t of from) {
      const c = laidOut(t, l, names);
      if (c)
        return `Both groups have as many readings for every ${called(c)} in your file, which looks like a layout that a plain deal would lose, ${NOT}.`;
      const day = inTurn(t);
      if (day) return `Your rows follow one another in time, and each is likely to be like the one before it, ${NOT}.`;
    }
  }
  const s = besideTheRows(m),
    done = s.filter((q) => !NOT_DONE.test(q.text)),
    says = (l1: RegExp[], where = s) => where.some((q) => l1.some((re) => re.test(q.text))),
    lots = s.some((q) => LOTS.test(q.text) && !/\bnot (?:\w+ )?(?:at )?random/i.test(q.text));
  if (
    says([...PICKED, ...TRIED], done) ||
    says(
      CHOSEN,
      s.filter((q) => !ANOTHER_TIME.test(q.text.replace(/\bif they\b/i, ""))),
    )
  )
    return `Your write-up says that this was picked, or some readings were left out, for how they came out, and then luck can\u2019t be judged fairly, ${NOT}.`;
  if (
    s.some((q) => {
      const k = LINES.exec(q.text);
      return !!k && Number(k[1]) > Number(k[2]) && Number(k[2]) > 1;
    })
  )
    return `Your write-up gives more lines than there were ${rows}, and some may have several, ${NOT}.`;
  if (says([TURNS], done))
    return `Your write-up says that the answer changes with which readings are left out, and one count of luck would hide that, ${NOT}.`;
  if (
    says(
      [...ALLOWED, WITHIN],
      s.filter((q) => !/\b(?:did not|didn['\u2019]t|next time|should have|if i)\b/i.test(q.text)),
    )
  )
    return `Your write-up allows for something else in its sums, which a plain deal of the rows can\u2019t do, ${NOT}.`;
  if (pairs) {
    if (done.some((q) => MORE_THAN_ONE.test(q.text) || (/\b(?:are|were|is|was) (?:both |all )?(?:me|myself)\b/i.test(q.text) && MONTHS.test(q.text))))
      return `Your write-up says that some of the pairs belong together, and those can\u2019t be dealt out singly, ${NOT}.`;
    if (
      !names.some((n) => TIMES.test(n)) &&
      !s.some((q) => turned(q.text)) &&
      s.some((q) => ONE_FIRST.test(q.text) && names.some((n) => said(q.text, n)))
    )
      return `Everybody seems to have had one of the two before the other, and practice or tiredness could be behind the change, ${NOT}.`;
  } else {
    const s = besideTheRows(m).filter((q) => !ANOTHER_TIME.test(q.text)),
      says = (l1: RegExp[]) => s.some((q) => l1.some((re) => re.test(q.text)));
    // "Mean of 5 bars" over a table of the two groups is the group's own average.
    const goes = s.some((q) => {
      const k = MEAN_OF.exec(q.text);
      return !!k && !sizes.includes(countsIn(k[1]!)[0]!);
    });
    if (goes || says(AVERAGED))
      return `Your write-up says that the numbers in the file are averages of several readings, and luck can only be tried on the readings themselves, ${NOT}.`;
    if (says([...SPLIT, TWICE, MONTHS, PAIRED]))
      return `Your write-up says that some things gave more than one of the rows, and rows that belong together can\u2019t be dealt out singly, ${NOT}.`;
    if (l.way !== "partners" && says(BOTH))
      return `Your write-up says that the same ones were measured both ways, and then the two groups aren\u2019t separate, ${NOT}.`;
    const total = sizes.reduce((a, b) => a + b, 0),
      homes = s.some((q) => [...q.text.matchAll(HOMES)].some((k) => (countsIn(k[1]!)[0] ?? 2) < total * 0.75 && countsIn(k[1]!)[0] !== 1));
    if (homes || says([...WHOLE, TOGETHER, FROM_TWO]))
      return `Your write-up says that whole classes, places or batches were compared, and what is in one of them can be alike for that reason alone, ${NOT}.`;
    if (l.way !== "partners" && says(ONE_GO))
      return `Your write-up says that some of one group were made or measured in one go, and those can be alike for that reason alone, ${NOT}.`;
    if (
      l.way !== "partners" &&
      s.some((q) => new Set([...q.text.matchAll(WEEKDAY)].map((k) => k[0].toLowerCase())).size > 1 && names.some((n) => said(q.text, n)))
    )
      return `Your write-up says that some of one group were made or measured in one go, and those can be alike for that reason alone, ${NOT}.`;
    if (!personLike(row) && !lots && s.some((q) => FRIENDS.test(q.text) && !THANKS.test(q.text)))
      return `Your write-up speaks of people who may each stand behind several ${rows}, ${NOT}.`;
  }
  // What a row is: the graph's own word for it, and the heading of the column that numbers them. "Reading" and "line" are what a row is called where nothing says.
  const id = from[0]?.cols.find((c) => new Set(c.raw).size === c.raw.length && !c.levels?.length && (c.type !== "number" || numbered(c))),
    whats = [
      VAGUE.test(row) ? "" : row,
      (id?.short ?? id?.name ?? "").replace(/_/g, " ").replace(/\s*\b(?:id|no|number|num|code|ref)\b\.?$/i, ""),
    ].filter((w) => w && !VAGUE.test(w)),
    // "Claimants with a lawyer won more often": the title's own first word, where nothing else says who a row is.
    people = whats.some(someone) || (!whats.length && someone(fill(r.title, r).split(/\s/)[0]!.replace(/s$/, ""))),
    own = lots || s.some((q) => OWN.test(q.text));
  if (!own && !people && whats.some((w) => PART.test(w)))
    return `Several ${rows} can come from one person, plant or place, and your write-up doesn\u2019t say that each had one of its own, ${NOT}.`;
  if (!own && !people && (l.way === "labels" || l.way === "shares") && !whats.some((w) => NATURE.test(w)) && !NATURE.test(r.names.scale ?? ""))
    return `Your write-up doesn\u2019t say that the ${rows} were done in a mixed-up order or that lots were drawn for them, and something that one group shared could be behind the gap, ${NOT}.`;
  // How many there were. 480 loads and one that timed out are 479.
  const n = sizes.reduce((a, b) => a + b, 0),
    given = m.sentences.flatMap((q) => countsIn(q.text)),
    ofRows = (w: string) => /^(?:people|children|men|women)$/i.test(w) || someone(w.replace(/s$/i, "")) || rows.split(" ").at(-1) === w.toLowerCase(),
    // "28 swimmers who were really 14 people."
    fewer = pairs
      ? undefined
      : s
          .flatMap((q) => [...q.text.matchAll(REALLY)])
          .filter((k) => ofRows((k[2] ?? k[4])!))
          .find((k) => ((c) => c > 1 && c < n * 0.75 && !sizes.includes(c))(countsIn(k[1] ?? k[3] ?? "")[0] ?? 0)),
    near = (k: number) => given.some((v) => v >= k && v <= k * 1.05 + 1);
  if (fewer)
    return `Your write-up gives ${fewer[1] ?? fewer[3]} ${(fewer[2] ?? fewer[4])!.toLowerCase()} and the graph has ${n.toLocaleString("en-GB")} readings, and some may have given several, ${NOT}.`;
  if (!near(n) && !near(data.rows) && !(sizes.length > 1 && sizes.every(near)))
    return `Your write-up doesn\u2019t say that there were ${n.toLocaleString("en-GB")} separate ${rows}, and some of the readings may belong together, ${NOT}.`;
  return null;
}
/** People and animals learn and tire. Where nothing says that some of them had the second one first, a change may be that, and the reader is told so. */
export function maybePractice(g: Checked, names: string[], m: Around): boolean {
  const row = g.recipe.names.row ?? "";
  return (
    (someone(row) || /\b(?:dogs?|cats?|horses?|birds?|mice|mouse|rats?|animals?|child(?:ren)?|people)\b/i.test(row)) &&
    !names.some((n) => TIMES.test(n)) &&
    !besideTheRows(m).some((q) => turned(q.text))
  );
}
/** "Half had the new knife first", "in an order drawn by lot". */
const turned = (s: string): boolean => SWAPPED.test(s) && /\b(?:first|order|before|which|start(?:ed|ing)|began)\b/i.test(s);
const said = (s: string, name: string): boolean => {
  const have = new Set(wordsOf(s).map((w) => w.w));
  return wordsOf(name).some((w) => !w.small && have.has(w.w));
};
