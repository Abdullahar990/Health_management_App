'use client';

import Link from 'next/link';
import Clinic from '@/components/Clinic';
import styles from './admin.module.css';

export default function AdminDashboard() {
    return (
        <Clinic>{({ data }) => (
            <>
                <h1 className={styles.pageTitle}>Admin Dashboard</h1>
                <div className={styles.cards}>
                    {[
                        ['Total Patients', data.patients.length, '#1f6fa8', '/admin/patients'],
                        ['Total Doctors', data.doctors.length, '#1e7e45', '/admin/doctors'],
                        ['Total Appointments', data.appointments.length, '#c0392b', '/admin/appointments'],
                    ].map(([title, value, color, href]) => (
                        <Link key={href} href={href} className={styles.statCard} style={{ borderTopColor: color }}>
                            <h2>{title}</h2>
                            <p style={{ color }}>{value}</p>
                        </Link>
                    ))}
                </div>
            </>
        )}</Clinic>
    );
}
