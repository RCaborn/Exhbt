import { CopyLink } from "@/components/ui/CopyLink";

/** Words as they will be pasted, with what is theirs to fill in marked. */
export const Marked = ({ words }: { words: string }) => words.split(/(\[[^\]]+\])/).map((part, i) => (part.startsWith("[") ? <mark key={i}>{part}</mark> : part));

/** A text to paste, under the name of where it goes. `note` says who or what it is for, before it is read. `bare`: with only the room for its button. */
export function Words({ words, note, name, heading: Heading, copy = "Copy words", bare }: { words: string; note?: string; name: string; heading?: "h3" | "h4"; copy?: string; bare?: boolean }) {
  return (
    <div className="aff-words">
      {Heading && <Heading>{name}</Heading>}
      {note && <p className="aff-note">{note}</p>}
      <p>
        <Marked words={words} />
      </p>
      {bare ? <span className="aff-copy" /> : <CopyLink href={words} words label={copy} name={`${copy}: ${name}`} size="sm" />}
    </div>
  );
}
