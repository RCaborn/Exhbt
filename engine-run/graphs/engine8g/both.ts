/**
 * Both of two things a title sets moving are the finding. "Hedges thinned as ditches filled" has two halves, and a picture that lights the hedges alone tells one of them.
 * "Ayr had more rain than Hull" is about Ayr: only a name that does something of its own counts here.
 */
const MOVES =
    /\b(?:rose|rises?|rising|fell|falls?|falling|grew|grows?|climb(?:s|ed)?|drop(?:s|ped)?|shrank|shrinks?|doubl(?:es|ed)|halv(?:es|ed)|trebled|tripled|increas(?:es|ed)|decreas(?:es|ed)|declin(?:es|ed)|gain(?:s|ed)|lost|loses?|spread|warm(?:s|ed)|cool(?:s|ed)|peak(?:s|ed)|slow(?:s|ed)|sped up|improv(?:es|ed)|worsen(?:s|ed)|weaken(?:s|ed)|strengthen(?:s|ed)|widen(?:s|ed)|narrow(?:s|ed)|thinn(?:s|ed)|thicken(?:s|ed)|fill(?:s|ed)|empt(?:ies|ied)|fad(?:es|ed)|returned|vanished|disappeared|collapsed|recover(?:s|ed)|(?:went|go(?:es)?|came|comes?) (?:up|down|back)|took over|died (?:out|back|off)|dipped|jumped|soared|slid|sank|swelled|stayed|stays?|held|holds|barely (?:moved|changed)|did not|didn['\u2019]t|kept|remained)\b/i,
  JOIN = /\b(?:as|while|whilst|when|whereas|and|but|though|although)\b/i,
  /** What sets one against the other in a single claim. */ THAN =
    /\b(?:than|faster|slower|sooner|later|earlier|after|before|because|against|despite)\b/i;
/** Whether the second named thing moves as well as the first, given where each name stands in the title. */
export function bothMove(title: string, a: { at: number; name: string }, b: { at: number; name: string }): boolean {
  const mid = title.slice(a.at + a.name.length, b.at),
    move = MOVES.exec(mid),
    rest = title.slice(b.at + b.name.length);
  if (!move || THAN.test(mid) || !JOIN.test(mid.slice(move.index + move[0].length))) return false;
  const own = MOVES.exec(rest);
  return (
    !!own &&
    !/[,;]|\b(?:and|but|than)\b/i.test(rest.slice(0, own.index)) &&
    rest.slice(0, own.index).trim().split(/\s+/).length <= 6 &&
    !/\bthan\b/i.test(rest)
  );
}
