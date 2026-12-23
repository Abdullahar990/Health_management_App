'use client'
import styles from './Dashboard.module.css'
import Link from 'next/link'
import Clinic from '@/components/Clinic'
import { hm, nextAppointment } from '@/lib/slots'

export default function Dashboard() {
    return (
        <Clinic>{({ data }) => {
            const next = nextAppointment(data.mine)
            const unread = data.notifications.filter((n) => !n.read).length
            const cards = [
                ['Book Appointment', 'Schedule a new appointment with a doctor', '/appointments/book', 'Book Now'],
                ['Appointment History', 'View your past and upcoming appointments', '/appointments/history', 'View History'],
                ['Check-In', next ? `Next: ${next.type}, ${next.date} at ${hm(next.time)}` : 'You have no upcoming appointment',
                    next ? `/checkin/${next.id}` : '/appointments/history', next ? 'Check-In' : 'View History'],
                ['Notifications', `${unread} unread`, '/notifications', 'View Notifications'],
            ]
            return (
                <main className={styles.dashboardContainer}>
                    <h1 className={styles.dashboardTitle}>Patient Dashboard</h1>
                    <p className={styles.welcome}>Signed in to the demo as {data.visitor.name}.</p>
                    <div className={styles.dashboardCards}>
                        {cards.map(([title, text, href, label]) => (
                            <div key={title} className={styles.dashboardCard}>
                                <h2>{title}</h2>
                                <p>{text}</p>
                                <Link href={href} className={styles.cardButton}>{label}</Link>
                            </div>
                        ))}
                    </div>
                </main>
            )
        }}</Clinic>
    )
}
