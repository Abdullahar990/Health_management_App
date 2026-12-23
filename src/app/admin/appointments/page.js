'use client';

import Clinic from '@/components/Clinic';
import { supabase } from '@/lib/supabase';
import { hm } from '@/lib/slots';
import styles from '../admin.module.css';

export default function AppointmentsPage() {
    return (
        <Clinic>{({ data, off, run }) => (
            <>
                <h1 className={styles.pageTitle}>Manage Appointments</h1>
                {data.appointments.length === 0 ? <p>There are no appointments.</p> : (
                    <div className={styles.tableWrap} role="region" aria-label="Appointments" tabIndex={0}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Patient</th><th>Doctor</th><th>Type</th><th>Date & Time</th>
                                    <th>Location</th><th>Status</th><th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.appointments.map((a) => (
                                    <tr key={a.id}>
                                        <td>{a.patient?.name}</td>
                                        <td>{a.doctor?.name}</td>
                                        <td>{a.type}</td>
                                        <td>{a.date} at {hm(a.time)}</td>
                                        <td>{a.location}</td>
                                        <td>{a.status.replace('_', ' ')}</td>
                                        <td>
                                            <button
                                                type="button"
                                                className={`${styles.actionButton} ${styles.deleteButton}`}
                                                disabled={off}
                                                onClick={() => confirm('Delete this appointment?')
                                                    && run(supabase.from('appointments').delete().eq('id', a.id))}
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </>
        )}</Clinic>
    );
}
