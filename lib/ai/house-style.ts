/**
 * How anything the AI writes for Exhbt should read (decision 0041): the writing guide in
 * `.claude/skills/no-ai-slop/`, cut down to what a prompt needs. Every prompt that writes sentences a person will
 * read carries it, except the figure pick, whose alt text was left out on purpose (0041 says why). Reading a file only
 * copies, so it doesn't.
 */
export const HOUSE_STYLE = `- Plain British English. No hype, exclamation marks or em dashes. These five rules are for sentences you write, never for words you copy.
- State the fact and stop: no verdict on it ("important", "valuable", "key role"), and no tail such as ", showing…" or ", highlighting…".
- Make the point directly: no "not X but Y", no question you answer yourself, and no colon that sets up a reveal. A verdict or a contrast that the person's own work reached is a finding, so report it as it stands.
- Cut "successfully", "effectively", "truly" and "simply".
- If a sentence would fit another person or job unchanged, make it specific with the facts given, or cut it.`;
