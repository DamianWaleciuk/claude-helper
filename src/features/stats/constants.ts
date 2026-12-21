/** Projects told apart in the table; the rest are one row. */
export const PROJECTS_SHOWN = 5
/** A project with nothing counted for this many months is forgotten. */
export const PROJECT_KEPT_MONTHS = 12
/** Days of data needed, and the days of the week the advice looks at. */
export const ADVICE_DAYS = 7
/** The share of the week's input that was written anew to an expired cache, from which it is told. */
export const REBUILT_FROM_SHARE = 0.2
/** The share of the week's cost that agents took. */
export const AGENTS_FROM_SHARE = 0.6
/** The share of the week's cost that one project of several took. */
export const PROJECT_FROM_SHARE = 0.7
/** How much more than the week before the week cost. */
export const GREW_FROM = 0.5
/** Where the store keeps the tokens by day and month, the projects and the hours. */
export const TOKENS_KEY = 'tokens-1'
export const PROJECTS_KEY = 'projects-1'
/** The weeks the charts of the busy times look at, this one and those before it; each can be looked at alone. */
export const RHYTHM_WEEKS = 8
/** The days whose hours are kept: what those weeks hold. */
export const RHYTHM_DAYS = RHYTHM_WEEKS * 7
/** The hours in a row told as the busiest. */
export const BUSIEST_HOURS = 3
export const HOURS_KEY = 'hours-1'
export const HOURS_OF_DAY = 24
/** The lengths of the periods told beside each other: a week and a month of days. */
export const WEEK_DAYS = 7
export const MONTH_DAYS = 30
