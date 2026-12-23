import { dateLimits, openSlots } from '@/lib/slots'
import styles from '@/app/appointments/Appointments.module.css'

export default function SlotFields({ date, time, onDate, onTime }) {
    const { min, max } = dateLimits()
    const slots = openSlots(date)
    return (
        <>
        <div className={styles.formRow}>
            <div className={styles.formGroup}>
                <label htmlFor="date">Date</label>
                <input id="date" type="date" min={min} max={max} value={date} onChange={(e) => onDate(e.target.value)} required />
            </div>
            <div className={styles.formGroup}>
                <label htmlFor="time">Time</label>
                <select id="time" value={time} onChange={(e) => onTime(e.target.value)} required>
                    <option value="">Select time</option>
                    {slots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                </select>
            </div>
        </div>
        {!slots.length && <p role="status">No slots are left today. Choose another date.</p>}
        </>
    )
}
