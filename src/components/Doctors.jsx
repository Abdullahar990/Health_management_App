'use client'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Loaded } from './Clinic'
import Segmented from './Segmented'
import SheetLink from './SheetLink'
import { Note } from './States'
import { nextFree, sayDay } from '@/lib/booking'
import useClock from '@/lib/useClock'

export const initials = (name) => name.replace(/^Dr\.\s*(Sample\s+)?/, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()

function availability(doctor, appointments) {
    if (!doctor.available) return { words: 'Not taking bookings' }
    const free = nextFree(appointments, doctor.id)
    // The day and time stay on one line together.
    return free ? { words: `Next free: ${`${sayDay(free.date)}, ${free.time}`.replaceAll(' ', '\u00a0')}`, soon: true } : { words: 'No free time in the next 6 months' }
}

// The home page is the first step of booking: who to see.
export default function Doctors() {
    const [field, setField] = useState('')
    useClock()
    return (
        <main className="page narrow">
            <h1>Who would you like to see?</h1>
            <Loaded label="Loading doctors...">{({ data, preview }) => {
                const fields = [...new Set(data.doctors.map((d) => d.specialization))]
                const active = fields.includes(field) ? field : ''
                const shown = data.doctors.filter((d) => !active || d.specialization === active)
                return (
                    <>
                        <p className="lead">Choose a doctor, then a day and a time.{preview && ' These are sample doctors and times; booking one starts your own private demo.'}</p>
                        {fields.length > 1 && (
                            <div className="filter-bar">
                                <Segmented label="Field" items={[['', 'All'], ...fields.map((f) => [f, f])]} value={active} onChange={setField} />
                            </div>
                        )}
                        {!shown.length && <Note><p>There are no doctors yet.</p></Note>}
                        <ul className="rows" aria-label="Doctors">
                            {shown.map((doctor) => {
                                const { words, soon } = availability(doctor, data.appointments)
                                const inside = (
                                    <>
                                        <span className="initials" aria-hidden="true">{initials(doctor.name)}</span>
                                        <span className="grow">
                                            <strong>{doctor.name}</strong>
                                            <span className="muted">{doctor.specialization}</span>
                                            <span className={soon ? 'free' : 'muted'}>{words}</span>
                                        </span>
                                    </>
                                )
                                return (
                                    <li key={doctor.id}>
                                        {doctor.available
                                            ? <SheetLink className="row-item" href={`/appointments/book?doctor_id=${doctor.id}`}>{inside}<ChevronRight className="icon" aria-hidden="true" /></SheetLink>
                                            : <div className="row-item off">{inside}</div>}
                                    </li>
                                )
                            })}
                        </ul>
                    </>
                )
            }}</Loaded>
        </main>
    )
}
