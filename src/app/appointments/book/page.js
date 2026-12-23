'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Clinic from '@/components/Clinic'
import SlotFields from '@/components/SlotFields'
import { supabase } from '@/lib/supabase'
import styles from '../Appointments.module.css'

const TYPES = ['General Checkup', 'Consultation', 'Follow-up', 'Vaccination', 'Specialist Referral']
const LOCATIONS = ['Main Hospital', 'Downtown Clinic', 'North Clinic', 'South Branch', 'Telehealth']

export default function Page() {
    return (
        <Suspense fallback={<p className={styles.loading}>Loading...</p>}>
            <Clinic>{(clinic) => <BookForm {...clinic} />}</Clinic>
        </Suspense>
    )
}

function BookForm({ data, off, run }) {
    const router = useRouter()
    const doctors = data.doctors.filter((d) => d.available)
    const wanted = useSearchParams().get('doctor_id')
    const [form, setForm] = useState({
        doctor: doctors.some((d) => String(d.id) === wanted) ? wanted : '',
        type: '', date: '', time: '', location: '',
    })
    const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

    const handleSubmit = async (e) => {
        e.preventDefault()
        const ok = await run(supabase.rpc('book', {
            p_doctor: Number(form.doctor), p_type: form.type, p_location: form.location,
            p_date: form.date, p_time: form.time,
        }))
        if (ok) router.push('/appointments/history')
    }

    const select = (key, label, placeholder, options) => (
        <div className={styles.formGroup}>
            <label htmlFor={key}>{label}</label>
            <select id={key} value={form[key]} onChange={(e) => set(key)(e.target.value)} required>
                <option value="">{placeholder}</option>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
        </div>
    )

    return (
        <main className={styles.appointmentContainer}>
            <h1 className={styles.appointmentTitle}>Book an Appointment</h1>
            {!doctors.length && <p className={styles.noAppointments}>No doctor is available right now.</p>}
            <form className={styles.appointmentForm} onSubmit={handleSubmit}>
                {select('type', 'Appointment Type', 'Select appointment type', TYPES.map((t) => [t, t]))}
                {select('doctor', 'Select Doctor', 'Select doctor', doctors.map((d) => [d.id, `${d.name} - ${d.specialization}`]))}
                <SlotFields date={form.date} time={form.time} onDate={set('date')} onTime={set('time')} />
                {select('location', 'Location', 'Select location', LOCATIONS.map((l) => [l, l]))}
                <button className={styles.appointmentButton} type="submit" disabled={off}>Book Appointment</button>
            </form>
        </main>
    )
}
