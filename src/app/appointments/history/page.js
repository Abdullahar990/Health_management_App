'use client'
import Link from 'next/link'
import Clinic from '@/components/Clinic'
import { supabase } from '@/lib/supabase'
import { canCheckIn, canReschedule, hm, isoDay } from '@/lib/slots'
import styles from '../Appointments.module.css'

const LABELS = { scheduled: 'Upcoming', rescheduled: 'Rescheduled', checked_in: 'Checked in' }

export default function AppointmentHistory() {
    return (
        <Clinic>{({ data, off, run }) => (
            <main className={styles.appointmentContainer}>
                <h1 className={styles.appointmentTitle}>Appointment History</h1>

                {data.mine.length > 0 ? (
                    <div className={styles.appointmentList}>
                        {data.mine.map((a) => {
                            const past = a.date < isoDay()
                            const cancel = () => confirm('Cancel this appointment?')
                                && run(supabase.from('appointments').delete().eq('id', a.id))
                            return (
                                <div key={a.id} className={`${styles.appointmentCard} ${a.status === 'checked_in' ? styles.completed : styles.upcoming}`}>
                                    <div className={styles.appointmentHeader}>
                                        <h2>{a.type}</h2>
                                        <span className={styles.appointmentStatus}>
                                            {past && a.status !== 'checked_in' ? 'Past' : LABELS[a.status]}
                                        </span>
                                    </div>
                                    <div className={styles.appointmentDetails}>
                                        <p><strong>Date:</strong> {a.date}</p>
                                        <p><strong>Time:</strong> {hm(a.time)}</p>
                                        <p><strong>Doctor:</strong> {a.doctor?.name}</p>
                                        <p><strong>Location:</strong> {a.location}</p>
                                    </div>
                                    {canReschedule(a) && (
                                        <div className={styles.appointmentActions}>
                                            {canCheckIn(a) && <Link href={`/checkin/${a.id}`} className={styles.checkinLink}>Check in</Link>}
                                            <Link href={`/appointments/reschedule?id=${a.id}`} className={styles.rescheduleButton}>Reschedule</Link>
                                            <button type="button" className={styles.cancelButton} onClick={cancel} disabled={off}>Cancel</button>
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    <p className={styles.noAppointments}>You have no appointments. <Link href="/appointments/book">Book one</Link>.</p>
                )}
            </main>
        )}</Clinic>
    )
}
