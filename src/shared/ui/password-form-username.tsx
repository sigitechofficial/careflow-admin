/**
 * ACC-1: the account a password form belongs to, for the browser's password manager.
 *
 * A password field with no username field in the same <form> makes Chrome take the nearest earlier
 * text input as the username (in CareFlow, the top bar's "Find anything" box), fill the saved
 * sign-in email into it and open the search results. Chrome's recommended fix: a username field
 * inside the form, visually hidden but present (not display:none), read-only and skipped by
 * keyboard and screen readers.
 */
export function PasswordFormUsername({ value }: { value: string | null | undefined }) {
  return (
    <input
      type="text"
      name="username"
      autoComplete="username"
      value={value ?? ''}
      readOnly
      tabIndex={-1}
      aria-hidden="true"
      data-testid="password-form-username"
      className="sr-only"
    />
  )
}

/** Stops the browser's own submit (a page reload) and runs the form's action instead. */
export function onFormSubmit(action: () => void | Promise<void>) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    void action()
  }
}
