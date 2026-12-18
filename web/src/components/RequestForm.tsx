import { useState } from 'react'

interface Props {
  featureName: string
  intent: string
  onChange: (next: { featureName?: string; intent?: string }) => void
  onSubmit: () => void
  onCancel: () => void
  busy: boolean
  disabled: boolean
}

export const EXAMPLES = [
  { name: 'Social login', intent: 'Let shoppers sign in with Google and keep the items already in their cart.' },
  { name: 'Wishlist', intent: 'Let signed-in customers save products to a wishlist and move them to the cart later.' },
  { name: 'Shipping emails', intent: 'Email the customer when their order status changes to shipped, with the tracking number.' },
]

export function RequestForm({ featureName, intent, onChange, onSubmit, onCancel, busy, disabled }: Props) {
  const [touched, setTouched] = useState(false)
  const tooShort = intent.trim().length < 5
  const showError = touched && tooShort

  return (
    <form
      className="request"
      onSubmit={(e) => {
        e.preventDefault()
        setTouched(true)
        if (!tooShort && !busy) onSubmit()
      }}
    >
      <div className="field field-name">
        <label htmlFor="feature-name">Feature name</label>
        <input
          id="feature-name"
          value={featureName}
          placeholder="e.g. Social login"
          onChange={(e) => onChange({ featureName: e.target.value })}
          disabled={busy}
        />
      </div>
      <div className="field field-intent">
        <label htmlFor="intent">What should it do?</label>
        <textarea
          id="intent"
          rows={1}
          value={intent}
          placeholder="Describe the feature in plain words"
          aria-invalid={showError}
          aria-describedby={showError ? 'intent-error' : undefined}
          onChange={(e) => onChange({ intent: e.target.value })}
          onBlur={() => setTouched(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
          disabled={busy}
        />
        {showError && (
          <p id="intent-error" className="field-error">
            Describe the feature in at least a few words.
          </p>
        )}
      </div>
      <div className="request-actions">
        {busy ? (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={disabled}>
            Request decision
          </button>
        )}
      </div>
    </form>
  )
}
