'use client'
import { useRouter, useSearchParams } from 'next/navigation'
import { useClinic } from './Clinic'
import Sheet from './Sheet'
import SlotPicker, { useSlot } from './SlotPicker'
import { AsleepNote, ErrorNote, Skeleton } from './States'
import { useToast } from './Toast'
import { supabase } from '@/lib/supabase'
import { canCheckIn, canReschedule, hm, isoDay, isOpen, PASSED } from '@/lib/slots'
import { longDay, shortDay } from '@/lib/booking'
import { closeSheet } from '@/lib/sheetHistory'

const BACK = '/appointments/history'

// Finds the appointment a sheet is about, or says why there is nothing to show.
function Visit({ id, title, children }) {
    const router = useRouter()
    const clinic = useClinic()
    const close = () => closeSheet(router, BACK)
    const appointment = clinic.data?.mine.find((a) => a.id === id)
    if (appointment) return children({ ...clinic, appointment, close, title })
    return (
        <Sheet title={clinic.data ? 'Appointment not found' : title} onClose={close}>
            <div className="sheet-body">
                {clinic.failed && <ErrorNote>Your demo clinic could not be loaded.</ErrorNote>}
                {!clinic.data && !clinic.failed && <Skeleton label="Loading..." count={1} />}
                {clinic.data && <button type="button" className="btn btn-plain" onClick={close}>Your appointments</button>}
            </div>
        </Sheet>
    )
}

const Summary = ({ a }) => <p>{a.type} with {a.doctor?.name}, {longDay(a.date)} at {hm(a.time)}, {a.location}.</p>

export function MoveSheet() {
    const id = Number(useSearchParams().get('id'))
    return <Visit id={id} title="Move appointment">{(props) => <Move key={id} {...props} />}</Visit>
}

function Move({ appointment, data, close, title, asleep, off, message, setMessage, run }) {
    const toast = useToast()
    const [slot, setSlot] = useSlot(data.appointments, appointment.doctor_id, appointment.id)

    const over = appointment.date < isoDay()
    if (!canReschedule(appointment) || over) {
        return (
            <Sheet title={title} onClose={close}>
                <div className="sheet-body">
                    <p>{over ? 'This visit is over' : 'You have checked in'}, so it can no longer be moved.</p>
                    <button type="button" className="btn btn-plain" onClick={close}>Your appointments</button>
                </div>
            </Sheet>
        )
    }

    const submit = async (e) => {
        e.preventDefault()
        if (!isOpen(slot.date, slot.time)) return setMessage(PASSED)
        if (await run(supabase.rpc('reschedule', { p_id: appointment.id, p_date: slot.date, p_time: slot.time, p_offset: new Date().getTimezoneOffset() }))) {
            toast(`Moved to ${shortDay(slot.date)}, ${slot.time}.`)
            close()
        }
    }

    return (
        <Sheet title={title} onClose={close}>
            <form className="sheet-body" onSubmit={submit}>
                <Summary a={appointment} />
                {asleep && <AsleepNote>The database is asleep, so changes are off.</AsleepNote>}
                <SlotPicker appointments={data.appointments} doctor={appointment.doctor_id} own={appointment.id} value={slot}
                    onChange={(next) => { setMessage(''); setSlot(next) }} />
                <div className="sheet-foot">
                    {message && <p className="problem" role="alert">{message}</p>}
                    <button type="submit" className="btn btn-primary big" disabled={!slot.time || off}>
                        {slot.time ? <>Move to <span className="nowrap">{shortDay(slot.date)}, {slot.time}</span></> : 'Choose a time'}
                    </button>
                </div>
            </form>
        </Sheet>
    )
}

export function CheckInSheet({ id }) {
    return <Visit id={id} title="Check in">{(props) => <CheckIn {...props} />}</Visit>
}

function CheckIn({ appointment, close, title, off, message, run }) {
    const done = appointment.status === 'checked_in'
    return (
        <Sheet title={done ? 'You are checked in' : title} onClose={close}>
            <div className="sheet-body">
                <Summary a={appointment} />
                {done ? <p role="status">This is a demo, so nobody is waiting for you.</p> : <p className="muted">You can check in on the day of the appointment.</p>}
                {message && <p className="problem" role="alert">{message}</p>}
                {done
                    ? <button type="button" className="btn btn-primary big" onClick={close}>Your appointments</button>
                    : <button type="button" className="btn btn-primary big" disabled={off || !canCheckIn(appointment)}
                        onClick={() => run(supabase.rpc('check_in', { p_id: appointment.id }))}>Check in now</button>}
            </div>
        </Sheet>
    )
}
