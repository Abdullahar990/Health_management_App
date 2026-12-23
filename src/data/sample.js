// The same rows health.start_demo creates, shown read-only when the database cannot be reached.
import { isoDay } from '../lib/slots.js';

export function sampleRows() {
    const doctor = (id, name, specialization, email, available) =>
        ({ id, name: `Dr. Sample ${name}`, specialization, email: `${email}@clinic.example`, phone: `000-000${id}`, available });
    const appointment = (id, type, location, days, time) =>
        ({ id, patient_id: id, doctor_id: id, type, location, date: isoDay(new Date(), days), time, status: 'scheduled' });
    return {
        patients: [
            { id: 1, name: 'Sample Visitor', is_visitor: true },
            { id: 2, name: 'Sample Patient A', is_visitor: false },
            { id: 3, name: 'Sample Patient B', is_visitor: false },
        ],
        doctors: [
            doctor(1, 'Amin', 'General medicine', 'amin', true),
            doctor(2, 'Baig', 'Cardiology', 'baig', true),
            doctor(3, 'Chaudhry', 'Dermatology', 'chaudhry', true),
            doctor(4, 'Dar', 'Paediatrics', 'dar', false),
        ],
        appointments: [
            appointment(1, 'General Checkup', 'Main Hospital', 0, '16:30:00'),
            appointment(2, 'Follow-up', 'North Clinic', 1, '10:00:00'),
            appointment(3, 'Consultation', 'Main Hospital', 2, '11:30:00'),
        ],
        notifications: [{
            id: 1, type: 'welcome', read: false, created_at: new Date().toISOString(),
            message: 'Welcome. This is a private demo clinic with made-up people.',
        }],
    };
}
