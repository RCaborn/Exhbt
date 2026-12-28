/**
 * THE SWITCH for the lines for a job, for the student's CV or a form (decision 0067). The runtime variable EXHBT_LINES is "on" and
 * every student with job links gets them; unset, or set to anything else, only an admin trying it does. It is read on each
 * request, so nothing is baked in at build and it changes without a deploy. Off, nothing of it is drawn, sent or asked for, and
 * lines already written stay with their link.
 */
export const linesOn = (variable: string | undefined = process.env.EXHBT_LINES): boolean => variable === "on";
