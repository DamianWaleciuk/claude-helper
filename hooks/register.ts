import type { Register } from 'claude-code'

import { registerUsage } from '../src/features/usage'

// Composition root: one line per feature.
export const register: Register = on => {
  registerUsage(on)
}
