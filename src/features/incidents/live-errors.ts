import * as React from 'react'

export type FieldErrors = Record<string, string>

/**
 * The messages to show while someone corrects a form they tried to submit: each problem found at that
 * submit, for as long as it is still a problem. A message goes as soon as its field is right, and no
 * new message appears for a field the person has not reached yet (I-4).
 */
export function stillWrong(foundAtSubmit: FieldErrors, now: FieldErrors): FieldErrors {
  return Object.fromEntries(
    Object.keys(foundAtSubmit).flatMap((key) => (now[key] ? [[key, now[key]] as const] : [])),
  )
}

/**
 * Form messages that keep up with the form. `current` is what is wrong now; `show` is called with the
 * problems found when submitting, and `clear` when the form starts again.
 */
export function useLiveErrors(current: () => FieldErrors) {
  const [found, setFound] = React.useState<FieldErrors>({})
  const errors = Object.keys(found).length > 0 ? stillWrong(found, current()) : found
  const clear = React.useCallback(() => setFound({}), [])
  return { errors, show: setFound, clear }
}
