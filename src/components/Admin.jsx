'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Loaded, useClinic } from './Clinic'
import Segmented from './Segmented'
import Sheet, { ConfirmSheet } from './Sheet'
import { KEEP } from './StartForm'
import { AsleepNote, ErrorNote, Note } from './States'
import { useToast } from './Toast'
import { supabase } from '@/lib/supabase'
import { hm } from '@/lib/slots'
import { shortDay } from '@/lib/booking'
import { status } from './Appointments'

const TABS = [['/admin/appointments', 'Appointments'], ['/admin/doctors', 'Doctors'], ['/admin/patients', 'Patients']]

export function AdminFrame({ children }) {
    const path = usePathname()
    const router = useRouter()
    const { preview, message } = useClinic()
    return (
        <main className="page">
            <h1>Your clinic</h1>
            <p className="lead">You are the admin of your own demo clinic.</p>
            <Segmented label="Clinic section" items={TABS} value={path === '/admin' ? TABS[0][0] : path} onChange={(href) => router.push(href)} />
            {preview && (
                <div className="panel cta">
                    <div>
                        <strong>This is sample data. Start a demo to change it.</strong>
                        <p className="muted small">{KEEP}</p>
                    </div>
                    <Link className="btn btn-primary" href="/auth/register">Start demo</Link>
                </div>
            )}
            {message && <ErrorNote>{message}</ErrorNote>}
            {children}
        </main>
    )
}

// One solid table; on phones each row is a card and `data-label` names its values.
function Table({ label, columns, rows }) {
    return (
        <table className="table" aria-label={label}>
            <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
                {rows.map(([key, ...cells]) => (
                    <tr key={key}>{cells.map((cell, i) => <td key={columns[i]} data-label={columns[i]}>{cell}</td>)}</tr>
                ))}
            </tbody>
        </table>
    )
}

function ClinicAppointments({ data, off, run }) {
    const toast = useToast()
    const [doomed, setDoomed] = useState(null)
    const remove = async () => {
        if (await run(supabase.from('appointments').delete().eq('id', doomed.id))) toast('Appointment deleted.')
        setDoomed(null)
    }
    if (!data.appointments.length) return <Note><p>There are no appointments.</p></Note>
    return (
        <>
            <Table label="Appointments" columns={['Patient', 'Doctor', 'Type', 'When', 'Place', 'Status', 'Actions']} rows={data.appointments.map((a) => [a.id,
                a.patient?.name, a.doctor?.name, a.type, `${shortDay(a.date)}, ${hm(a.time)}`, a.location, status(a),
                <button key="x" type="button" className="btn btn-plain" disabled={off} onClick={() => setDoomed(a)} aria-label={`Delete appointment of ${a.patient?.name}, ${shortDay(a.date)}`}>Delete</button>])} />
            {doomed && (
                <ConfirmSheet title="Delete this appointment?" action="Delete appointment" onConfirm={remove} onClose={() => setDoomed(null)}>
                    <p>{doomed.patient?.name} with {doomed.doctor?.name}, {shortDay(doomed.date)} at {hm(doomed.time)}.</p>
                </ConfirmSheet>
            )}
        </>
    )
}

const EMPTY = { name: '', specialization: '', email: '', phone: '', available: true }
const FIELDS = [
    ['name', 'Name', { minLength: 2, maxLength: 60, required: true }],
    ['specialization', 'Specialization', { minLength: 2, maxLength: 60, required: true }],
    ['email', 'Email (made-up)', { type: 'email', maxLength: 120, required: true }],
    ['phone', 'Phone (made-up)', { maxLength: 30 }],
]
const doctors = () => supabase.from('doctors')

function DoctorForm({ doctor, asleep, off, run, message, onClose }) {
    const toast = useToast()
    const [form, setForm] = useState(doctor)
    const submit = async (e) => {
        e.preventDefault()
        const { id, name, specialization, email, phone, available } = form
        const row = { name: name.trim(), specialization: specialization.trim(), email: email.trim(), phone, available }
        if (await run(id ? doctors().update(row).eq('id', id) : doctors().insert(row))) {
            toast(id ? 'Changes saved.' : 'Doctor added.')
            onClose()
        }
    }
    return (
        <Sheet title={doctor.id ? 'Edit doctor' : 'New doctor'} onClose={onClose}>
            <form className="sheet-body" onSubmit={submit}>
                {FIELDS.map(([name, label, props]) => (
                    <label key={name} className="field">{label}
                        <input name={name} {...props} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
                    </label>
                ))}
                <label className="line">Available for booking
                    <input type="checkbox" role="switch" className="switch" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} />
                </label>
                {asleep && <AsleepNote>The database is asleep, so changes are off.</AsleepNote>}
                {message && <p className="problem" role="alert">{message}</p>}
                <button type="submit" className="btn btn-primary big" disabled={off}>{doctor.id ? 'Save changes' : 'Add doctor'}</button>
            </form>
        </Sheet>
    )
}

function ClinicDoctors({ data, asleep, off, busy, run, message, setMessage }) {
    const toast = useToast()
    // null: no sheet. An object with an id edits that doctor, without one adds a doctor.
    const [form, setForm] = useState(null)
    const [doomed, setDoomed] = useState(null)
    const edit = (doctor) => { setMessage(''); setForm(doctor) }
    // Not while saving: the button that opened the form gets the focus back when it closes.
    const closed = off && !busy
    const remove = async () => {
        if (await run(doctors().delete().eq('id', doomed.id))) toast('Doctor deleted.')
        setDoomed(null)
    }
    return (
        <>
            <button type="button" className="btn btn-primary add" disabled={closed} onClick={() => edit(EMPTY)}>Add doctor</button>
            {!data.doctors.length ? <Note><p>There are no doctors yet.</p></Note> : (
                <Table label="Doctors" columns={['Name', 'Field', 'Email', 'Phone', 'Available', 'Actions']} rows={data.doctors.map((d) => [d.id,
                    d.name, d.specialization, d.email, d.phone,
                    <label key="a" className="tap"><input type="checkbox" role="switch" className="switch" aria-label={`${d.name} available`} checked={d.available} disabled={off}
                        onChange={() => run(doctors().update({ available: !d.available }).eq('id', d.id))} /></label>,
                    <span key="x" className="actions">
                        <button type="button" className="btn btn-plain" disabled={closed} onClick={() => edit(d)} aria-label={`Edit ${d.name}`}>Edit</button>
                        <button type="button" className="btn btn-plain" disabled={off} onClick={() => setDoomed(d)} aria-label={`Delete ${d.name}`}>Delete</button>
                    </span>])} />
            )}
            {form && <DoctorForm doctor={form} asleep={asleep} off={off} run={run} message={message} onClose={() => setForm(null)} />}
            {doomed && (
                <ConfirmSheet title={`Delete ${doomed.name}?`} action="Delete doctor" onConfirm={remove} onClose={() => setDoomed(null)}>
                    <p>Their appointments are deleted too.</p>
                </ConfirmSheet>
            )}
        </>
    )
}

function ClinicPatients({ data }) {
    return <Table label="Patients" columns={['Name', 'Who', 'Appointments']} rows={data.patients.map((p) => [p.id,
        p.name, p.is_visitor ? 'You' : 'Made-up patient', data.appointments.filter((a) => a.patient_id === p.id).length])} />
}

const VIEWS = { appointments: ClinicAppointments, doctors: ClinicDoctors, patients: ClinicPatients }

export default function Admin({ view }) {
    const View = VIEWS[view]
    return <Loaded label="Loading your clinic...">{(clinic) => <View {...clinic} />}</Loaded>
}
