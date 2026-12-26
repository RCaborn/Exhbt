/** A column that says whose row it is, in any subject that measures people. */
export const PERSON =
  /^(?:(?:participants?|ppts?|pps?|p ?id|pids?|part|subj(?:ect)?s?|s ?id|sub|respondents?|responders?|response|volunteers?|persons?|people|student|pupil|child|infant|baby|patient|player|athlete|swimmer|runner|rider|cyclist|user|listener|speaker|reader|viewer|judge|rater|tester|taster|teacher|nurse|worker|driver|member|client|case|names?|who|initials|customer|visitor|musician|dancer|gymnast)\b[\s_.]*(?:id|no|num\w*|code|ref|#)?|(?:id))$/i;

/** Words that end as a person's do and are things: "printer" and "filter". */
const THINGS =
  /^(?:number|order|water|paper|layer|computer|container|printer|sensor|motor|reactor|river|tower|trailer|filter|factor|letter|litter|cluster|quarter|semester|chapter|centimeter|meter|timer|counter|buffer|polymer|transistor|resistor|capacitor|conductor|inductor|rotor|error|vector|sector|colou?r|flavor|odor|floor|door|liquor|corridor|visor|tutor group|plant|variant|coolant|sealant|deodorant|restaurant|elephant|event|treatment|experiment|segment|element|component|ingredient|solvent|current|percent|document|agent|department|apartment|environment|statement|comment|monument|fragment|pigment|continent|incident|accident|moment|parent material|quadrant|constant|list|playlist|checklist|cyst|mist|twist|amphibian|median|other|user agent|tier|barrier|carrier|courier|pier|supplier|identifier|power|flower|shower|cover|over|under|after|date order|corner|border|folder|powder|cylinder|gender|cider|spider|tiger|badger|burger|finger|trigger|poster|plaster|monster|rooster|hamster|lobster|register|toaster|router|server|transmitter|receiver|converter|heater|cooler|boiler|beaker|breaker|marker|sticker|cracker|tracker|rubber|fibre|fiber|timber|chamber|member state|bumper|copper|pepper|stopper|wrapper|slipper|jumper|answer|soil layer|winter|summer|weather|leather|feather|gather|altogether|amplifier|inverter|converter|propell[eo]r|compressor|thruster|lander|crater|glacier|boulder|hanger|oyster|cantilever|lever|laser|mortar|conveyor|crusher|extruder|blower|chiller|dimmer|mower|digger|loader|bulldozer|excavator|tractor|shredder|toner|adapter|adaptor|connector|collector|detector|projector|reflector|injector|ejector|separator|condenser|evaporator|absorber|damper|spacer|fastener|washer|staple[r]?|skewer|cooker|fryer|juicer|locker|drawer|counter ?top|cellar|pillar|collar|scooter|helicopter|steamer|freighter|tanker|cruiser|starter|exhaust manifold|muffler|carburett?or|purifier|humidifier|hopper|damper|girder|rafter|ladder|gutter|sewer|culvert|weather ?station|aquifer|geyser|meander|otter|beaver|badger|adder|plover|warbler|kingfisher|woodpecker|sandpiper|grasshopper|spoonbill|alder|juniper|clover|heather|burr?ower)$/i;
/** "Climber", "cyclist", "assistant": the word a column gives those who took part, whatever they did. */
export const personLike = (w: string): boolean => {
  // Survey tools write "ResponseId" and "participantNo".
  w = w.replace(/([a-z])(?=[A-Z][a-z]|ID\b)/g, "$1 ");
  const q = w
    .trim()
    .replace(/[\s_.]*(?:id|no|num\w*|code|ref|#)\.?$/i, "")
    .trim();
  return (
    // "student_id" is "student id": an underscore is a letter to a pattern, and hid the word before it.
    PERSON.test(w.trim().replace(/_+/g, " ")) ||
    (/^[a-z]{3,}(?:er|or|ist|ian|ant)$/i.test(q) &&
      // What ends in -ator is a machine but for a few: "generator", "radiator" and "ventilator" beside "operator".
      !(
        /ator$/i.test(q) &&
        !/^(?:oper|spect|educ|cur|investig|navig|illustr|narr|moder|anim|administr|co-?ordin|comment|transl|facilit|negoti|cre|sen|or|collabor|demonstr|deleg|evalu|valid|annot|innov|decor)ator$/i.test(
          q,
        )
      ) &&
      !/(?:meter|metre|burner|planter|charger|holder|mixer|blender|grinder|dryer|washer|scanner|lighter|freezer|heater)$/i.test(q) &&
      !THINGS.test(q))
  );
};
const CODE = /^(?:(?:[a-z]{1,5}|[a-z]+[ _-])[-_ .]?\d{1,4}[a-z]?|#?\d{1,4})$/i;
/** People who stand in a file as codes, "P14" or "Player 7": the code is the student's own bookkeeping and tells a reader nothing. Places, plots and samples keep theirs, since a write-up speaks of them. */
export const codedPeople = (names: readonly string[], row?: string): boolean =>
  names.length > 1 &&
  personLike(row ?? "") &&
  names.every((n) => {
    const q = n.trim().split(/\s+/);
    return CODE.test(n.trim()) && (q.length === 1 || personLike(q[0]!) || /^(?:p|id)$/i.test(q[0]!));
  });
