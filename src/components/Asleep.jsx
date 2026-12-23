'use client'
import { useSession } from '@/lib/session'
import { AsleepNote } from './States'

export default function Asleep() {
    const { asleep } = useSession()
    if (!asleep) return null
    return (
        <div className="asleep">
            <AsleepNote>
                <p>The live database is asleep, so this is sample data and changes are off.</p>
                <button type="button" className="btn btn-plain" onClick={() => window.location.reload()}>Try again</button>
            </AsleepNote>
        </div>
    )
}
