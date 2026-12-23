'use client'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, CalendarDays, HeartPulse, LayoutGrid, SlidersHorizontal, Stethoscope } from 'lucide-react'
import { useClinic } from './Clinic'
import { ConfirmSheet } from './Sheet'
import { useSession } from '@/lib/session'
import { setTheme, watchTheme } from '@/lib/theme'
import { readable } from '@/lib/booking'
import { initRefraction } from '@/kit/glass.js'

const SECTIONS = [['doctors', '/', 'Doctors', Stethoscope], ['appointments', '/appointments/history', 'Appointments', CalendarDays], ['clinic', '/admin', 'Clinic', LayoutGrid]]
const sectionOf = (path) => {
    if (path.startsWith('/admin')) return 'clinic'
    if (['/appointments/history', '/appointments/reschedule', '/dashboard'].includes(path) || path.startsWith('/checkin/')) return 'appointments'
    return path === '/notifications' || path.startsWith('/auth/') ? '' : 'doctors'
}

// A button on the bar and its menu, which is a sibling of the bar so glass is never inside glass.
function usePopover() {
    const [open, setOpen] = useState(false)
    const button = useRef(null)
    const menu = useRef(null)
    const close = useCallback(() => setOpen(false), [])

    useEffect(() => {
        if (!open) return
        menu.current.querySelector('input, a, button').focus()
        const outside = (e) => { if (!menu.current.contains(e.target) && !button.current.contains(e.target)) close() }
        const escape = (e) => {
            if (e.key !== 'Escape') return
            close()
            button.current.focus()
        }
        document.addEventListener('pointerdown', outside)
        document.addEventListener('focusin', outside)
        document.addEventListener('keydown', escape)
        return () => {
            document.removeEventListener('pointerdown', outside)
            document.removeEventListener('focusin', outside)
            document.removeEventListener('keydown', escape)
        }
    }, [open, close])

    return [{ open, close, toggle: () => setOpen((value) => !value) }, button, menu]
}

export default function Chrome() {
    const path = usePathname()
    const router = useRouter()
    const { session, signOut } = useSession()
    const { data } = useClinic()
    const [bell, bellButton, bellMenu] = usePopover()
    const [display, displayButton, displayMenu] = usePopover()
    const [ending, setEnding] = useState(false)
    const [seenPath, setSeenPath] = useState(path)
    const dark = useSyncExternalStore(watchTheme, () => document.documentElement.dataset.theme === 'dark', () => false)
    const section = sectionOf(path)
    const unread = data?.notifications.filter((n) => !n.read).length ?? 0

    if (seenPath !== path) {
        setSeenPath(path)
        bell.close()
        display.close()
    }

    useEffect(() => initRefraction(), [])

    const end = async () => {
        await signOut()
        setEnding(false)
        router.push('/auth/register')
    }

    return (
        <>
            <div className="top-wrap">
                <header className="top glass" data-refract>
                    <Link href="/" className="brand" aria-label="Clinic Demo, home"><HeartPulse className="icon" aria-hidden="true" /><span>Clinic Demo</span></Link>
                    <nav className="top-links" aria-label="Main">
                        {SECTIONS.map(([key, href, label]) => <Link key={key} className="btn btn-bar" href={href} aria-current={section === key ? 'page' : undefined}>{label}</Link>)}
                    </nav>
                    <button ref={bellButton} type="button" className="icon-btn bell" aria-label={`Notifications, ${unread} unread`} aria-expanded={bell.open} aria-controls="bell-menu" onClick={bell.toggle}>
                        <Bell className="icon" aria-hidden="true" />
                        {unread > 0 && <span className="count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
                    </button>
                    <button ref={displayButton} type="button" className="icon-btn" aria-label="Display and demo options" aria-expanded={display.open} aria-controls="display-menu" onClick={display.toggle}>
                        <SlidersHorizontal className="icon" aria-hidden="true" />
                    </button>
                </header>
                <div ref={bellMenu} id="bell-menu" className="menu glass" hidden={!bell.open}>
                    <p className="row">{unread ? `${unread} unread` : data?.notifications.length ? 'All read' : 'No notifications yet'}</p>
                    {data?.notifications.slice(0, 3).map((n) => <p key={n.id} className="row note-line">{readable(n.message)}</p>)}
                    <Link className="row" href="/notifications" onClick={bell.close}>See all notifications</Link>
                </div>
                <div ref={displayMenu} id="display-menu" className="menu glass" data-refract hidden={!display.open}>
                    <label className="row">Dark appearance
                        <input className="switch" type="checkbox" role="switch" checked={dark} onChange={(e) => setTheme(e.target.checked)} />
                    </label>
                    {session && <button type="button" className="row" onClick={() => { display.close(); setEnding(true) }}>End demo</button>}
                </div>
            </div>
            <nav className="tabs glass" data-refract aria-label="Main">
                {SECTIONS.map(([key, href, label, Icon]) => (
                    <Link key={key} href={href} aria-current={section === key ? 'page' : undefined}><Icon className="icon" aria-hidden="true" />{label}</Link>
                ))}
            </nav>
            {ending && (
                <ConfirmSheet title="End this demo?" action="End demo" onConfirm={end} onClose={() => setEnding(false)}>
                    <p>You will not be able to get this clinic back.</p>
                </ConfirmSheet>
            )}
        </>
    )
}
