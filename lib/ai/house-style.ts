/**
 * How anything the AI writes for Exhbt should read (decision 0041): the writing guide in
 * `.claude/skills/no-ai-slop/`, cut down to what a prompt needs. Every prompt that writes sentences a person will
 * read carries it. Prompts that only copy or label (reading a file, picking a figure) don't.
 */
export const HOUSE_STYLE = `- Plain British English. No hype, exclamation marks or em dashes. This and the rules below are for sentences you write, never for words you copy.
- State the fact and stop: no verdict on it ("important", "valuable", "key role"), and no tail such as ", showing…" or ", highlighting…".
- Make the point directly: no "not X but Y", no question you answer yourself, and no colon that sets up a reveal.
- Cut "successfully", "effectively", "truly" and "simply".
- If a sentence would fit another person or job unchanged, make it specific with the facts given, or cut it.`;
