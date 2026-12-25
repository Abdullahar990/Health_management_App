'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import StartForm, { KEEP } from '@/components/StartForm'
import { useSession } from '@/lib/session'

export default function Register() {
    const { loading, session, asleep, starting, start } = useSession()
    const [busy, setBusy] = useState(false)
    const router = useRouter()

    const onName = async (name) => {
        setBusy(true)
        const message = await start(name)
        if (!message) router.push('/appointments/history')
        else setBusy(false)
        return message
    }

    return (
        <main className="page narrow">
            <h1>Start demo</h1>
            <div className="panel">
                {asleep || (session && !busy && !starting) ? (
                    <>
                        <p>{asleep ? 'The demo cannot be started right now.' : 'You already have a demo clinic.'}</p>
                        <p className="small">{KEEP}</p>
                        <Link className="btn btn-primary big" href="/appointments/history">{asleep ? 'Look at the sample data' : 'Continue to my clinic'}</Link>
                    </>
                ) : <StartForm onName={onName} disabled={loading} />}
            </div>
        </main>
    )
}
