import Link from 'next/link'
import { Note } from '@/components/States'

export default function NotFound() {
    return (
        <main className="page narrow">
            <h1>Page not found</h1>
            <Note>
                <p>There is nothing at this address.</p>
                <Link className="btn btn-primary" href="/">Find a doctor</Link>
            </Note>
        </main>
    )
}
