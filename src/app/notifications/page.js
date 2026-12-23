'use client'
import Clinic from '@/components/Clinic'
import { supabase } from '@/lib/supabase'
import styles from './Notifications.module.css'

const ICONS = { welcome: 'ℹ️', booking: '✅', reschedule: '🔔', check_in: '✅' }

export default function Notifications() {
    return (
        <Clinic>{({ data, off, run }) => (
            <main className={styles.notificationContainer}>
                <h1 className={styles.notificationTitle}>Notifications</h1>
                <p className={styles.unreadCount} role="status">{data.notifications.filter((n) => !n.read).length} unread</p>

                {data.notifications.length > 0 ? (
                    <ul className={styles.notificationList}>
                        {data.notifications.map((n) => (
                            <li key={n.id} className={`${styles.notificationCard} ${n.read ? '' : styles.unread}`}>
                                <div className={styles.notificationIcon} aria-hidden="true">{ICONS[n.type]}</div>
                                <div className={styles.notificationContent}>
                                    <p className={styles.notificationMessage}>{n.message}</p>
                                    <p className={styles.notificationDate}>{new Date(n.created_at).toLocaleDateString()}</p>
                                    {!n.read && (
                                        <button
                                            type="button"
                                            className={styles.readButton}
                                            disabled={off}
                                            onClick={() => run(supabase.from('notifications').update({ read: true }).eq('id', n.id))}
                                        >
                                            Mark as read
                                        </button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className={styles.noNotifications}>You have no notifications.</p>
                )}
            </main>
        )}</Clinic>
    )
}
