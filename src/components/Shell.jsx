'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from '@/lib/session'
import styles from './Shell.module.css'

const LINKS = [['/', 'Home'], ['/dashboard', 'Dashboard'], ['/doctors', 'Doctors'], ['/appointments/book', 'Book'],
    ['/appointments/history', 'My appointments'], ['/notifications', 'Notifications'], ['/admin', 'Admin']]

export default function Shell({ children }) {
    const path = usePathname()
    const router = useRouter()
    const { session, asleep, signOut } = useSession()

    const end = async () => {
        if (!confirm('End this demo? You will not be able to get this clinic back.')) return
        await signOut()
        router.push('/auth/register')
    }

    return (
        <>
            <p className={styles.banner}>Student demo with made-up people. Not a real health service. Do not enter real health information.</p>
            {asleep && (
                <p className={styles.asleep} role="status">
                    The live database is asleep, so this is sample data and changes are off.{' '}
                    <button type="button" className={styles.retry} onClick={() => window.location.reload()}>Try again</button>
                </p>
            )}
            {path !== '/' && path !== '/Homepage' && (
                <nav className={styles.nav} aria-label="Main">
                    {LINKS.map(([href, label]) => (
                        <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>
                    ))}
                    {session && <button type="button" onClick={end}>End demo</button>}
                </nav>
            )}
            {children}
        </>
    )
}
