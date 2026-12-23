'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import BookingSheet from './BookingSheet'
import { CheckInSheet, MoveSheet } from './VisitSheets'

// Sheets that have a URL, over whichever page is behind them.
export default function UrlSheets() {
    const path = usePathname()
    if (path === '/appointments/book') return <BookingOrNothing />
    if (path === '/appointments/reschedule') return <MoveSheet />
    if (path.startsWith('/checkin/')) return <CheckInSheet id={Number(path.slice(9))} />
    return null
}

// /appointments/book without a doctor is just the list.
function BookingOrNothing() {
    const id = useSearchParams().get('doctor_id')
    return id ? <BookingSheet /> : null
}
