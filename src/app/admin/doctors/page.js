'use client';

import { useState } from 'react';
import Clinic from '@/components/Clinic';
import { supabase } from '@/lib/supabase';
import styles from '../admin.module.css';

const EMPTY = { name: '', specialization: '', email: '', phone: '', available: true };
const FIELDS = [
    ['name', 'Name', { minLength: 2, maxLength: 60, required: true }],
    ['specialization', 'Specialization', { minLength: 2, maxLength: 60, required: true }],
    ['email', 'Email (made-up)', { type: 'email', maxLength: 120, required: true }],
    ['phone', 'Phone (made-up)', { maxLength: 30 }],
];

export default function DoctorsPage() {
    return <Clinic>{(clinic) => <Doctors {...clinic} />}</Clinic>;
}

function Doctors({ data, off, run }) {
    // null: form closed. An object with an id edits that doctor, without one adds a doctor.
    const [form, setForm] = useState(null);
    const table = () => supabase.from('doctors');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const { id, name, specialization, email, phone, available } = form;
        const row = { name: name.trim(), specialization: specialization.trim(), email: email.trim(), phone, available };
        if (await run(id ? table().update(row).eq('id', id) : table().insert(row))) setForm(null);
    };

    const remove = (doctor) => {
        if (confirm(`Delete ${doctor.name}? Their appointments are deleted too.`)) run(table().delete().eq('id', doctor.id));
    };

    return (
        <>
            <h1 className={styles.pageTitle}>Manage Doctors</h1>

            <button type="button" className={`${styles.submitButton} ${styles.toggle}`} onClick={() => setForm(form ? null : EMPTY)}>
                {form ? 'Close form' : 'Add New Doctor'}
            </button>

            {form && (
                <form key={form.id ?? 'new'} onSubmit={handleSubmit} className={styles.form}>
                    <h2>{form.id ? 'Edit doctor' : 'New doctor'}</h2>
                    {FIELDS.map(([name, label, props], i) => (
                        <div key={name} className={styles.formGroup}>
                            <label htmlFor={name}>{label}</label>
                            <input
                                id={name}
                                autoFocus={i === 0}
                                {...props}
                                value={form[name]}
                                onChange={(e) => setForm({ ...form, [name]: e.target.value })}
                            />
                        </div>
                    ))}
                    <label className={styles.check}>
                        <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} />
                        Available for booking
                    </label>
                    <button type="submit" className={styles.submitButton} disabled={off}>{form.id ? 'Save changes' : 'Add Doctor'}</button>
                </form>
            )}

            {data.doctors.length === 0 ? <p>There are no doctors yet.</p> : (
                <div className={styles.tableWrap} role="region" aria-label="Doctors" tabIndex={0}>
                    <table className={styles.table}>
                        <thead>
                            <tr><th>Name</th><th>Specialization</th><th>Email</th><th>Phone</th><th>Available</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                            {data.doctors.map((doctor) => (
                                <tr key={doctor.id}>
                                    <td>{doctor.name}</td>
                                    <td>{doctor.specialization}</td>
                                    <td>{doctor.email}</td>
                                    <td>{doctor.phone}</td>
                                    <td>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={doctor.available}
                                            aria-label={`${doctor.name} available`}
                                            className={styles.actionButton}
                                            disabled={off}
                                            onClick={() => run(table().update({ available: !doctor.available }).eq('id', doctor.id))}
                                        >
                                            {doctor.available ? 'Yes' : 'No'}
                                        </button>
                                    </td>
                                    <td>
                                        <button type="button" className={`${styles.actionButton} ${styles.editButton}`} onClick={() => setForm(doctor)}>
                                            Edit
                                        </button>
                                        <button type="button" className={`${styles.actionButton} ${styles.deleteButton}`} disabled={off} onClick={() => remove(doctor)}>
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
    );
}
