'use client'
import { useId, useState } from 'react'

export const KEEP = 'No email or password. You get a private demo clinic that is deleted after 24 hours.'

// Asks for the name. `onName` resolves to an error message, or nothing when the visitor can go on.
export default function StartForm({ onName, disabled, children }) {
    const id = useId()
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const submit = async (e) => {
        e.preventDefault()
        // Read here instead of kept in state: React would empty a field that was filled before the page started.
        const name = new FormData(e.currentTarget).get('name').trim()
        if (name.length < 2) return setError('Enter a name with at least 2 characters.')
        setBusy(true)
        setError('')
        const message = await onName(name)
        if (message) {
            setError(message)
            setBusy(false)
        }
    }

    return (
        <form className="stack" onSubmit={submit}>
            <div className="field">
                <label htmlFor={id}>Your name (a made-up one is fine)</label>
                <input id={id} name="name" type="text" autoComplete="off" minLength={2} maxLength={60} required />
            </div>
            <p className="small">{KEEP}</p>
            {children}
            {error && <p className="problem" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary big" disabled={disabled || busy}>{busy ? 'Starting...' : 'Start demo'}</button>
        </form>
    )
}
