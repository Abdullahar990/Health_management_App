import { redirect } from 'next/navigation'

// The old dashboard's cards are now the tab bar and this page.
export default function Dashboard() {
    redirect('/appointments/history')
}
