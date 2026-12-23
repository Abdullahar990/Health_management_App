'use client'
import { Bell, CalendarCheck, CalendarClock, Info } from 'lucide-react'
import { Loaded, useClinic } from '@/components/Clinic'
import { ErrorNote, Note } from '@/components/States'
import { supabase } from '@/lib/supabase'
import { readable, shortDay } from '@/lib/booking'
import { isoDay } from '@/lib/slots'

const ICONS = { welcome: Info, booking: CalendarCheck, reschedule: CalendarClock, check_in: CalendarCheck }

export default function Notifications() {
    const { message } = useClinic()
    return (
        <main className="page narrow">
            <h1>Notifications</h1>
            {message && <ErrorNote>{message}</ErrorNote>}
            <Loaded label="Loading notifications...">{({ data, off, run }) => (
                <>
                    <p className="lead" role="status">{data.notifications.filter((n) => !n.read).length} unread</p>
                    {!data.notifications.length && <Note><p>You have no notifications.</p></Note>}
                    <ul className="rows">
                        {data.notifications.map((n) => {
                            const Icon = ICONS[n.type] ?? Bell
                            return (
                                <li key={n.id} className="row-item">
                                    <Icon className="icon" aria-hidden="true" />
                                    <span className="grow">
                                        <span className={n.read ? 'muted' : 'unread'}>{readable(n.message)}</span>
                                        <span className="muted">{shortDay(isoDay(new Date(n.created_at)))}{!n.read && ', new'}</span>
                                    </span>
                                    {!n.read && (
                                        <button type="button" className="btn btn-plain" disabled={off}
                                            onClick={() => run(supabase.from('notifications').update({ read: true }).eq('id', n.id))}>Mark as read</button>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                </>
            )}</Loaded>
        </main>
    )
}
