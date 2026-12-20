import type { On } from 'claude-code'

import { registerContextView } from './presentation/view'

/** What fills the context window, and one piece of advice. */
export const registerContext = (on: On): void => {
  registerContextView(on)
}
