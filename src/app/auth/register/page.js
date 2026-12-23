'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useSession } from '@/lib/session'
import styles from '../Auth.module.css'

export default function Register() {
    const { loading, session, asleep, start } = useSession()
    const [name, setName] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const router = useRouter()

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (name.trim().length < 2) return setError('Enter a name with at least 2 characters.')
        setBusy(true)
        setError('')
        const message = await start(name.trim())
        if (!message) return router.push('/dashboard')
        setError(message)
        setBusy(false)
    }

    return (
        <main className={styles.authContainer}>
            <h1 className={styles.authTitle}>Start demo</h1>
            {asleep || (session && !busy && !error) ? (
                <p className={styles.authLink}>
                    <Link href="/dashboard">{asleep ? 'Look at the sample data' : 'You already have a demo clinic. Continue to it'}</Link>
                </p>
            ) : (
                <form className={styles.authForm} onSubmit={handleSubmit}>
                    <div className={styles.formGroup}>
                        <label htmlFor="name">Your name (a made-up one is fine)</label>
                        <input
                            id="name"
                            type="text"
                            autoComplete="off"
                            minLength={2}
                            maxLength={60}
                            value={name}
                            onChange={e => setName(e.target.value)}
                            required
                        />
                    </div>
                    {error && <p className={styles.authError} role="alert">{error}</p>}
                    <button className={styles.authButton} type="submit" disabled={loading || busy}>
                        {busy ? 'Starting...' : 'Start demo'}
                    </button>
                </form>
            )}
            <p className={styles.authLink}>No email or password. You get a private demo clinic that is deleted after 24 hours.</p>
        </main>
    )
}
