'use client'
import Link from 'next/link'
import { openSheet } from '@/lib/sheetHistory'

// A real link to a sheet's URL. A plain click opens the sheet over this page.
export default function SheetLink({ href, children, ...rest }) {
    const open = (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        openSheet(href)
    }
    return <Link href={href} scroll={false} {...rest} onClick={open}>{children}</Link>
}
