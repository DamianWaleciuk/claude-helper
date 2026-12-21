/** Every dash but the plain one: the hyphens of Unicode, the figure, en and em dashes, the bar and the minus. */
const DASHES = /[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g

/** The text with the plain `-` in place of every other dash. */
export const plainDashes = (text: string): string => text.replace(DASHES, '-')

export const hasDashes = (text: string): boolean => text.search(DASHES) !== -1

/** What Claude is told: the text it writes is put right anyway, so it had better write it so. */
export const RULE = `Never write an em dash, an en dash or any other dash but the plain hyphen-minus "-" (U+002D): not in answers, code, comments, commit messages or files. Where you would put a long dash, write " - ", or better a comma, a colon or a new sentence.`

/** Commands whose quoted text ends up written somewhere: a commit, a tag, a pull request, an issue, a release; `git -C dir` and `git -c key=value` too. */
const AUTHORING = /(^|[\s;&|(])(git(\s+-[Cc]\s+\S+)*\s+(commit|tag|notes)|gh\s+(pr|issue|release)\s+(create|edit|comment|review))\b/

/** Whether a command writes text of Claude's own somewhere it stays. Any other command keeps its dashes, as a search for one needs them. */
export const isAuthoring = (command: string): boolean => AUTHORING.test(command)
