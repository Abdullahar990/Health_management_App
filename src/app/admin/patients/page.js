'use client';

import Clinic from '@/components/Clinic';
import styles from '../admin.module.css';

export default function PatientsPage() {
    return (
        <Clinic>{({ data }) => (
            <>
                <h1 className={styles.pageTitle}>Patients</h1>
                <div className={styles.tableWrap} role="region" aria-label="Patients" tabIndex={0}>
                    <table className={styles.table}>
                        <thead>
                            <tr><th>Name</th><th>Who</th><th>Appointments</th></tr>
                        </thead>
                        <tbody>
                            {data.patients.map((patient) => (
                                <tr key={patient.id}>
                                    <td>{patient.name}</td>
                                    <td>{patient.is_visitor ? 'You' : 'Made-up patient'}</td>
                                    <td>{data.appointments.filter((a) => a.patient_id === patient.id).length}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </>
        )}</Clinic>
    );
}
