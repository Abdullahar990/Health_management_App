'use client'
import { useState } from 'react'
import Link from 'next/link'
import Clinic from '@/components/Clinic'
import styles from './Doctors.module.css'

export default function DoctorsPage() {
    return <Clinic>{({ data }) => <DoctorsList doctors={data.doctors} />}</Clinic>
}

function DoctorsList({ doctors }) {
    const [filter, setFilter] = useState('')
    const needle = filter.trim().toLowerCase()
    const shown = doctors.filter((d) => `${d.name} ${d.specialization}`.toLowerCase().includes(needle))

    return (
        <main className={styles.doctorsContainer}>
            <h1 className={styles.doctorsTitle}>Our Medical Team</h1>

            <div className={styles.searchBar}>
                <input
                    type="search"
                    aria-label="Search by name or specialization"
                    placeholder="Search by name or specialization"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className={styles.searchInput}
                />
            </div>

            {shown.length > 0 ? (
                <div className={styles.doctorsList}>
                    {shown.map((doctor) => (
                        <div key={doctor.id} className={styles.doctorCard}>
                            <div className={styles.doctorImage} aria-hidden="true">
                                <div className={styles.imagePlaceholder}>
                                    {doctor.name.replace(/^Dr\.\s*(Sample\s*)?/, '').charAt(0)}
                                </div>
                            </div>
                            <div className={styles.doctorInfo}>
                                <h2 className={styles.doctorName}>{doctor.name}</h2>
                                <p className={styles.doctorSpecialty}>{doctor.specialization}</p>
                                <p className={styles.doctorAvailability}>{doctor.available ? 'Available' : 'Not available'}</p>
                                {doctor.available && (
                                    <Link href={`/appointments/book?doctor_id=${doctor.id}`} className={styles.bookButton}>
                                        Book Appointment
                                    </Link>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <p className={styles.noDoctors}>{doctors.length ? 'No doctors found matching your search.' : 'There are no doctors yet.'}</p>
            )}
        </main>
    )
}
