/** What a summary loses most often, and the work cannot do without. */
export const KEEP = `Put a list "What holds" in the summary, one line for each of these that still holds:
- every instruction, preference and limit the user gave, above all what must not be done;
- every decision, and what was tried and dropped.
Each line has the user's own words, the exact names and figures, and the reason that was given ("because ..."): a rule without its reason is not kept.
The list is whole: no examples in place of it, no "and so on", nothing left out because there is much of it. Shorten everything else first. Where the conversation begins with an earlier summary, copy its list line by line and go on from there.
Never tell a guess as a decision.`

/** What the person asked of `/compact` is followed alone. */
export const instructionsFor = (asked: string | undefined): string => (asked?.trim() ? asked : KEEP)
