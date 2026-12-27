'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { CalendarPlus, Check } from 'lucide-react'
import { useClinic } from './Clinic'
import Sheet from './Sheet'
import SlotPicker, { Choice, useSlot } from './SlotPicker'
import StartForm from './StartForm'
import { AsleepNote, ErrorNote, Note, Skeleton } from './States'
import { useSession } from '@/lib/session'
import { supabase } from '@/lib/supabase'
import { ics, longDay, shortDay } from '@/lib/booking'
import { isOpen, PASSED } from '@/lib/slots'
import { closeSheet, replaceSheet } from '@/lib/sheetHistory'

const TYPES = ['General Checkup', 'Consultation', 'Follow-up', 'Vaccination', 'Specialist Referral']
const LOCATIONS = ['Main Hospital', 'Downtown Clinic', 'North Clinic', 'South Branch', 'Telehealth']

function download(appointment, doctor) {
    const url = URL.createObjectURL(new Blob([ics(appointment, doctor)], { type: 'text/calendar' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: 'appointment.ics' })
    link.click()
    URL.revokeObjectURL(url)
}

export default function BookingSheet() {
    const router = useRouter()
    const id = Number(useSearchParams().get('doctor_id'))
    const clinic = useClinic()
    // Kept while the demo starts: the sample doctor's id is not the id in the new clinic.
    const [held, setHeld] = useState(null)
    const close = () => closeSheet(router, '/')
    const doctor = held ?? clinic.data?.doctors.find((d) => d.id === id)

    if (!doctor || !doctor.available) {
        return (
            <Sheet title={!clinic.data ? 'Book' : doctor ? 'Not taking bookings' : 'Doctor not found'} onClose={close}>
                <div className="sheet-body">
                    {clinic.failed && <ErrorNote>Your demo clinic could not be loaded.</ErrorNote>}
                    {!clinic.data && !clinic.failed && <Skeleton label="Loading..." count={1} />}
                    {clinic.data && <button type="button" className="btn btn-plain" onClick={close}>See all doctors</button>}
                </div>
            </Sheet>
        )
    }
    return <Booking doctor={doctor} hold={setHeld} close={close} />
}

function Booking({ doctor, hold, close }) {
    const router = useRouter()
    const { data, preview, asleep, busy, message, setMessage, run, refresh } = useClinic()
    const { start } = useSession()
    const [step, setStep] = useState('pick')
    const [slot, setSlot] = useSlot(data?.appointments ?? [], doctor.id)
    const [type, setType] = useState(TYPES[0])
    const [location, setLocation] = useState(LOCATIONS[0])
    const [booked, setBooked] = useState(null)
    // Starting the demo takes a moment. Whoever closes the sheet or goes back in that time does not want the booking.
    const stopped = useRef(false), gone = useRef(false)
    useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])

    // The sheet may have been open for a while.
    const late = () => {
        if (isOpen(slot.date, slot.time)) return false
        setStep('pick')
        setSlot({ date: slot.date, time: '' })
        setMessage(PASSED)
        return true
    }

    const book = async (doctorId) => {
        if (late()) return
        const ok = await run(supabase.rpc('book', { p_doctor: doctorId, p_type: type, p_location: location, p_date: slot.date, p_time: slot.time, p_offset: new Date().getTimezoneOffset() }))
        setStep(ok ? 'done' : 'pick')
        if (ok) setBooked({ date: slot.date, time: slot.time, type, location })
    }

    const startAndBook = async (name) => {
        stopped.current = false
        hold(doctor)
        const error = await start(name)
        if (error) return error
        const next = await refresh()
        if (gone.current) return
        // Down: the app now shows the asleep notice, and booking is off.
        const real = next.data?.doctors.find((d) => d.name === doctor.name)
        if (!real) {
            setStep('pick')
            return
        }
        hold(real)
        replaceSheet(`/appointments/book?doctor_id=${real.id}`)
        if (!stopped.current) await book(real.id)
    }

    const submit = (e) => {
        e.preventDefault()
        if (!preview) book(doctor.id)
        else if (!late()) setStep('name')
    }

    const when = slot.time ? `${shortDay(slot.date)}, ${slot.time}` : ''
    const title = step === 'done' ? 'You are booked' : step === 'name' ? 'Your name' : doctor.name

    return (
        <Sheet title={title} onClose={close}>
            {step === 'done' && (
                <div className="sheet-body">
                    <p className="said" role="status"><Check className="icon" aria-hidden="true" />
                        {booked.type} with {doctor.name}, {longDay(booked.date)} at {booked.time}, {booked.location}.</p>
                    <div className="sheet-actions">
                        <button type="button" className="btn btn-plain" onClick={() => download(booked, doctor.name)}><CalendarPlus className="icon" aria-hidden="true" />Add to calendar</button>
                        <button type="button" className="btn btn-primary" onClick={() => router.replace('/appointments/history')}>See my appointments</button>
                    </div>
                </div>
            )}
            {step === 'name' && (
                <div className="sheet-body">
                    <p>Booking {doctor.name}{when && `, ${when}`}.</p>
                    <StartForm onName={startAndBook} disabled={asleep}>
                        <p className="small">This is a student demo. Do not enter real health information.</p>
                    </StartForm>
                    <button type="button" className="btn btn-plain" onClick={() => { stopped.current = true; setStep('pick') }}>Back</button>
                </div>
            )}
            {step === 'pick' && !data && (
                <div className="sheet-body">
                    <ErrorNote>Your demo clinic could not be loaded. Close this and try again.</ErrorNote>
                </div>
            )}
            {step === 'pick' && data && (
                <form className="sheet-body" onSubmit={submit}>
                    <p className="muted">{doctor.specialization}</p>
                    {asleep && <AsleepNote>The database is asleep, so booking is off.</AsleepNote>}
                    <SlotPicker appointments={data.appointments} doctor={doctor.id} value={slot} onChange={(next) => { setMessage(''); setSlot(next) }} />
                    <Choice name="type" legend="Type of visit" options={TYPES} value={type} onChange={setType} />
                    <Choice name="place" legend="Place" options={LOCATIONS} value={location} onChange={setLocation} />
                    <div className="sheet-foot">
                        {message && <Note role="alert">{message}</Note>}
                        <button type="submit" className="btn btn-primary big" disabled={!slot.time || asleep || busy}>{when ? <>Book <span className="nowrap">{when}</span></> : 'Choose a time'}</button>
                    </div>
                </form>
            )}
        </Sheet>
    )
}
