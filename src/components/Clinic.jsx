'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useSession } from '@/lib/session'
import { ask, plain, supabase } from '@/lib/supabase'
import { byDateTime } from '@/lib/slots'
import { sampleRows } from '@/data/sample'
import { ErrorNote, Skeleton } from './States'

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

// A visitor without an account looks at the sample clinic. Nothing in it is theirs.
const preview = () => ({ ...shape(sampleRows()), mine: [], notifications: [] })

const ClinicContext = createContext(null)
export const useClinic = () => useContext(ClinicContext)

// Loads the visitor's clinic once for every page and the top bar, with the sample-data fallback.
export default function ClinicProvider({ children }) {
    const { loading, session, asleep, setAsleep, starting, signOut } = useSession()
    const path = usePathname()
    const [result, setResult] = useState({})
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    const [seenPath, setSeenPath] = useState(path)
    const userId = session?.user.id

    if (seenPath !== path) {
        setSeenPath(path)
        setMessage('')
    }

    const refresh = useCallback(() => fetchClinic().then(async (next) => {
        if (next.down) setAsleep(true)
        else if (next.gone) await signOut()
        else {
            const { data } = await supabase.auth.getSession()
            setResult({ ...next, userId: data.session?.user.id })
        }
        return next
    }), [setAsleep, signOut])

    useEffect(() => {
        if (!loading && userId && !asleep && !starting) refresh()
        // refresh changes identity on every provider render; the account, database state and page are what matter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, userId, asleep, starting, path])

    // A write through Supabase: keeps its error message, reloads, and resolves to true on success.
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

    const isPreview = !asleep && !loading && (!userId || starting)
    const sample = useMemo(() => (asleep ? shape(sampleRows()) : isPreview ? preview() : null), [asleep, isPreview])
    const own = !loading && result.userId === userId ? result : {}
    const value = {
        data: sample ?? own.data,
        preview: isPreview,
        failed: !sample && !!own.error,
        asleep,
        off: asleep || isPreview || busy,
        busy,
        message,
        setMessage,
        run,
        refresh,
    }
    return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>
}

// Renders children with the clinic once it is there.
export function Loaded({ children, label = 'Loading...', count = 3 }) {
    const clinic = useClinic()
    if (clinic.failed) {
        return (
            <ErrorNote>
                <p>Your demo clinic could not be loaded.</p>
                <button type="button" className="btn btn-plain" onClick={clinic.refresh}>Try again</button>
            </ErrorNote>
        )
    }
    if (!clinic.data) return <Skeleton label={label} count={count} />
    return children(clinic)
}
