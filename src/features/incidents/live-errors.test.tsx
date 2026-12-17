import { fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { stillWrong, useLiveErrors, type FieldErrors } from './live-errors'

function Form() {
  const [name, setName] = React.useState('')
  const [kind, setKind] = React.useState('')
  const find = (): FieldErrors => ({
    ...(name ? {} : { name: 'Enter a name' }),
    ...(kind === 'other' ? { detail: 'Describe it' } : {}),
  })
  const { errors, show } = useLiveErrors(find)
  return (
    <>
      <input aria-label="name" value={name} onChange={(e) => setName(e.target.value)} />
      <input aria-label="kind" value={kind} onChange={(e) => setKind(e.target.value)} />
      <button onClick={() => show(find())}>Save</button>
      <p>{Object.values(errors).join('|') || 'no errors'}</p>
    </>
  )
}

describe('useLiveErrors (I-4)', () => {
  it('says nothing before saving, and clears a message as soon as its field is right', () => {
    render(<Form />)
    expect(screen.getByText('no errors')).toBeTruthy()
    fireEvent.click(screen.getByText('Save'))
    expect(screen.getByText('Enter a name')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Abeeha' } })
    expect(screen.getByText('no errors')).toBeTruthy()
  })

  it('does not raise a new message for a field not reached yet', () => {
    render(<Form />)
    fireEvent.click(screen.getByText('Save'))
    fireEvent.change(screen.getByLabelText('kind'), { target: { value: 'other' } })
    expect(screen.getByText('Enter a name')).toBeTruthy()
  })

  it('updates the message when the field is wrong in a different way', () => {
    expect(stillWrong({ when: 'Enter the date', gone: 'x' }, { when: 'In the future', extra: 'y' })).toEqual({ when: 'In the future' })
  })
})
