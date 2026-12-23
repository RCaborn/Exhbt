import { APEX } from "@/lib/hosts";

const ADDRESS = new RegExp(`([a-z0-9-]+\\.${APEX.replaceAll(".", "\\.")})`);

/** A sentence with an address in it, which stays in one piece: its line breaks before it and never at its hyphen. */
export const Whole = ({ children }: { children: string }) =>
  children.split(ADDRESS).map((part, i) => (i % 2 ? <span key={i} className="start-whole">{part}</span> : part));
