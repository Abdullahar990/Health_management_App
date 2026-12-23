import Link from 'next/link';
import styles from './admin.module.css';

export default function AdminLayout({ children }) {
    return (
        <div className={styles.adminContainer}>
            <aside className={styles.sidebar}>
                <p className={styles.sidebarTitle}>Admin Panel</p>
                <nav className={styles.navigation} aria-label="Admin">
                    <Link href="/admin" className={styles.navLink}>Overview</Link>
                    <Link href="/admin/patients" className={styles.navLink}>Patients</Link>
                    <Link href="/admin/doctors" className={styles.navLink}>Doctors</Link>
                    <Link href="/admin/appointments" className={styles.navLink}>Appointments</Link>
                </nav>
            </aside>
            <main className={styles.mainContent}>
                <p className={styles.adminNote}>You are the admin of your own demo clinic.</p>
                {children}
            </main>
        </div>
    );
}
