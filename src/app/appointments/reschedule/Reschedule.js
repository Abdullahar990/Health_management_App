'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import Clinic from '@/components/Clinic'
import SlotFields from '@/components/SlotFields'
import { supabase } from '@/lib/supabase'
import { canReschedule, hm } from '@/lib/slots'
import styles from '../Appointments.module.css'

export default function Reschedule() {
    const id = Number(useSearchParams().get('id'))
    return <Clinic>{({ data, ...clinic }) => <Form key={id} appointment={data.mine.find((a) => a.id === id)} {...clinic} />}</Clinic>
}

function Form({ appointment, off, run }) {
    const router = useRouter()
    const [date, setDate] = useState('')
    const [time, setTime] = useState('')

    if (!appointment || !canReschedule(appointment)) {
        return (
            <p className={styles.noAppointments}>
                {appointment ? 'You have checked in, so this can no longer be moved.' : 'Appointment not found.'}{' '}
                <Link href="/appointments/history">Back to your appointments</Link>
            </p>
        )
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (await run(supabase.rpc('reschedule', { p_id: appointment.id, p_date: date, p_time: time }))) {
            router.push('/appointments/history')
        }
    }

    return (
        <main className={styles.appointmentContainer}>
            <h1 className={styles.appointmentTitle}>Reschedule Appointment</h1>

            <div className={styles.appointmentDetails}>
                <h2>Current Appointment Details</h2>
                <p><strong>Type:</strong> {appointment.type}</p>
                <p><strong>Doctor:</strong> {appointment.doctor?.name}</p>
                <p><strong>Date:</strong> {appointment.date}</p>
                <p><strong>Time:</strong> {hm(appointment.time)}</p>
            </div>

            <form className={styles.appointmentForm} onSubmit={handleSubmit}>
                <SlotFields date={date} time={time} onDate={setDate} onTime={setTime} />
                <button className={styles.appointmentButton} type="submit" disabled={off}>Reschedule Appointment</button>
            </form>
        </main>
    )
}
