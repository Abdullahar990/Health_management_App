'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import Clinic from '@/components/Clinic'
import { supabase } from '@/lib/supabase'
import { canCheckIn, hm } from '@/lib/slots'
import styles from './Checkin.module.css'

export default function Checkin() {
    const id = Number(useParams().checkin)

    return (
        <Clinic>{({ data, off, run }) => {
            const appointment = data.mine.find((a) => a.id === id)
            if (!appointment) {
                return <p className={styles.loading}>Appointment not found. <Link href="/appointments/history">Your appointments</Link></p>
            }
            return (
                <main className={styles.checkinContainer}>
                    <h1 className={styles.checkinTitle}>Appointment Check-In</h1>

                    {appointment.status !== 'checked_in' ? (
                        <>
                            <div className={styles.appointmentDetails}>
                                <h2>Your Appointment Details</h2>
                                <div className={styles.detailsCard}>
                                    <p><strong>Doctor:</strong> {appointment.doctor?.name}</p>
                                    <p><strong>Type:</strong> {appointment.type}</p>
                                    <p><strong>Date:</strong> {appointment.date}</p>
                                    <p><strong>Time:</strong> {hm(appointment.time)}</p>
                                    <p><strong>Location:</strong> {appointment.location}</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className={styles.checkinButton}
                                onClick={() => run(supabase.rpc('check_in', { p_id: appointment.id }))}
                                disabled={off || !canCheckIn(appointment)}
                            >
                                Check In Now
                            </button>

                            <p className={styles.checkinNote}>You can check in on the day of the appointment.</p>
                        </>
                    ) : (
                        <div className={styles.checkinSuccess} role="status">
                            <div className={styles.successIcon} aria-hidden="true">✓</div>
                            <h2>You are checked in</h2>
                            <p>This is a demo, so nobody is waiting for you.</p>
                            <Link href="/dashboard" className={styles.backButton}>Back to Dashboard</Link>
                        </div>
                    )}
                </main>
            )
        }}</Clinic>
    )
}
