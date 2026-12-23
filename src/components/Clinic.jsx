'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from '@/lib/session'
import { ask, plain, supabase } from '@/lib/supabase'
import { byDateTime } from '@/lib/slots'
import { sampleRows } from '@/data/sample'
import styles from './Shell.module.css'

function shape({ patients, doctors, appointments, notifications }) {
    const visitor = patients.find((p) => p.is_visitor)
    const all = appointments.map((a) => ({
        ...a,
        doctor: doctors.find((d) => d.id === a.doctor_id),
        patient: patients.find((p) => p.id === a.patient_id),
    })).sort(byDateTime)
    return { patients, doctors, notifications, visitor, appointments: all, mine: all.filter((a) => a.patient_id === visitor.id) }
}

async function fetchClinic() {
    const results = await Promise.all([
        ask(supabase.from('patients').select().order('id')),
        ask(supabase.from('doctors').select().order('id')),
        ask(supabase.from('appointments').select()),
        ask(supabase.from('notifications').select().order('id', { ascending: false }).limit(100)),
    ])
    if (results.some((r) => r.down)) return { down: true }
    if (results.some((r) => r.error)) return { error: true }
    const [patients, doctors, appointments, notifications] = results.map((r) => r.data)
    // No patient record for this account: the demo clinic no longer exists.
    if (!patients.some((p) => p.is_visitor)) return { gone: true }
    return { data: shape({ patients, doctors, appointments, notifications }) }
}

// Loads the visitor's clinic and handles loading, errors and the sample-data fallback for every page.
export default function Clinic({ children }) {
    const { loading, session, asleep, setAsleep, signOut } = useSession()
    const router = useRouter()
    const [result, setResult] = useState(null)
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    const userId = session?.user.id

    const refresh = useCallback(() => fetchClinic().then((next) => {
        if (next.down) setAsleep(true)
        else if (next.gone) signOut()
        else setResult(next)
    }), [setAsleep, signOut])

    useEffect(() => {
        if (!loading && userId && !asleep) refresh()
        // refresh changes identity on every provider render; the account and database state are what matter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, userId, asleep])

    useEffect(() => {
        if (!loading && !userId && !asleep) router.replace('/auth/register')
    }, [loading, userId, asleep, router])

    // A write through Supabase: shows its error, reloads, and resolves to true on success.
    const run = async (request) => {
        setBusy(true)
        setMessage('')
        const { error, down } = await ask(request)
        if (down) setAsleep(true)
        else {
            if (error) setMessage(plain(error))
            await refresh()
        }
        setBusy(false)
        return !error
    }

    const data = asleep ? shape(sampleRows()) : result?.data
    if (!asleep && result?.error) {
        return (
            <div className={styles.state} role="alert">
                <p>Your demo clinic could not be loaded.</p>
                <button type="button" className={styles.action} onClick={() => { setResult(null); refresh() }}>Try again</button>
            </div>
        )
    }
    if (loading || !data) return <p className={styles.state} role="status">Loading...</p>
    return (
        <>
            {message && <p className={styles.error} role="alert">{message}</p>}
            {children({ data, asleep, off: asleep || busy, run })}
        </>
    )
}
