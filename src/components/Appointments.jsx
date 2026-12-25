'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Loaded, useClinic } from './Clinic'
import { ConfirmSheet } from './Sheet'
import SheetLink from './SheetLink'
import { ErrorNote, Note } from './States'
import { useToast } from './Toast'
import { supabase } from '@/lib/supabase'
import { canCheckIn, canReschedule, hm, isoDay, nextAppointment } from '@/lib/slots'
import { longDay, shortDay } from '@/lib/booking'

export function status(a) {
    if (a.status === 'checked_in') return 'Checked in'
    if (a.date < isoDay()) return 'Past'
    return a.status === 'rescheduled' ? 'Rescheduled' : 'Upcoming'
}

function Actions({ a, off, onCancel }) {
    // A visit that is over can be neither moved nor cancelled.
    if (!canReschedule(a) || a.date < isoDay()) return null
    const about = `${a.type}, ${shortDay(a.date)}`
    return (
        <div className="actions">
            {canCheckIn(a) && <SheetLink className="btn btn-primary" href={`/checkin/${a.id}`} aria-label={`Check in: ${about}`}>Check in</SheetLink>}
            <SheetLink className="btn btn-plain" href={`/appointments/reschedule?id=${a.id}`} aria-label={`Move: ${about}`}>Move</SheetLink>
            <button type="button" className="btn btn-plain" disabled={off} onClick={() => onCancel(a)} aria-label={`Cancel: ${about}`}>Cancel</button>
        </div>
    )
}

function Row({ a, ...rest }) {
    return (
        <li className="row-item quiet">
            <span className="grow">
                <strong>{shortDay(a.date)} at {hm(a.time)}</strong>
                <span className="muted">{a.type} with {a.doctor?.name}, {a.location}</span>
                <span className="muted">{status(a)}</span>
            </span>
            <Actions a={a} {...rest} />
        </li>
    )
}

export default function Appointments() {
    const { run, message, off } = useClinic()
    const toast = useToast()
    const [cancel, setCancel] = useState(null)

    const remove = async () => {
        if (await run(supabase.from('appointments').delete().eq('id', cancel.id))) toast('Appointment cancelled.')
        setCancel(null)
    }

    return (
        <main className="page">
            <h1>My appointments</h1>
            {message && <ErrorNote>{message}</ErrorNote>}
            <Loaded label="Loading appointments...">{({ data }) => {
                const next = nextAppointment(data.mine)
                const open = (a) => a !== next && a.status !== 'checked_in' && a.date >= isoDay()
                const coming = data.mine.filter(open)
                const earlier = data.mine.filter((a) => a !== next && !open(a)).reverse()
                const props = { off, onCancel: setCancel }
                return (
                    <>
                        {next ? (
                            <section className="next" aria-labelledby="next-title">
                                <p className="muted">Next, {status(next).toLowerCase()}</p>
                                <h2 id="next-title">{longDay(next.date)} at&nbsp;{hm(next.time)}</h2>
                                <p>{next.type} with {next.doctor?.name}, {next.location}</p>
                                {!canCheckIn(next) && <p className="muted">Check in opens on {longDay(next.date)}, the day of the appointment.</p>}
                                <Actions a={next} {...props} />
                            </section>
                        ) : (
                            <Note>
                                <p>{data.mine.length ? 'You have no upcoming appointment.' : 'You have no appointments yet.'}</p>
                                <Link className="btn btn-primary" href="/">Find a doctor</Link>
                            </Note>
                        )}
                        {[['Also coming up', coming], ['Earlier', earlier]].map(([title, list]) => list.length > 0 && (
                            <section key={title}>
                                <h2 className="section">{title}</h2>
                                <ul className="rows">{list.map((a) => <Row key={a.id} a={a} {...props} />)}</ul>
                            </section>
                        ))}
                    </>
                )
            }}</Loaded>
            {cancel && (
                <ConfirmSheet title="Cancel this appointment?" action="Cancel appointment" onConfirm={remove} onClose={() => setCancel(null)}>
                    <p>{cancel.type} with {cancel.doctor?.name}, {longDay(cancel.date)} at {hm(cancel.time)}.</p>
                </ConfirmSheet>
            )}
        </main>
    )
}
