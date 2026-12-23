import React from 'react';
import styles from './page.module.css';
import { Calendar, CheckSquare, Lock } from 'lucide-react';
import Link from 'next/link';

const Homepage = () => {
    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <div className={styles.logo}>
                    <h1>HA</h1>
                    <p>Health Appointments demo</p>
                </div>
                <nav className={styles.auth} aria-label="Main">
                    <Link className={styles.registerBtn} href="/auth/register">Start demo</Link>
                    <Link className={styles.loginBtn} href="/dashboard">Dashboard</Link>
                </nav>
            </header>

            <main>
                <section className={styles.hero}>
                    <div className={styles.heroContent}>
                        <h2>Streamlined Healthcare<br />Appointments & Bookings</h2>
                        <p>Try a clinic appointment system with made-up doctors and patients: book, move and check in, then manage the clinic as its admin.</p>
                        <Link className={styles.ctaButton} href="/auth/register">Start demo</Link>
                    </div>
                </section>

                <section className={styles.features}>
                    <h3>What You Can Try</h3>
                    <div className={styles.featureCards}>
                        <div className={styles.featureCard}>
                            <Calendar size={48} color="#1565c0" />
                            <h4>Booking</h4>
                            <p>Pick a doctor, a date and a half-hour slot</p>
                        </div>
                        <div className={styles.featureCard}>
                            <Lock size={48} color="#1565c0" />
                            <h4>Private Clinic</h4>
                            <p>Only you see it, and it is deleted after 24 hours</p>
                        </div>
                        <div className={styles.featureCard}>
                            <CheckSquare size={48} color="#1565c0" />
                            <h4>Appointment Tracking</h4>
                            <p>Reschedule, check in, cancel and read updates</p>
                        </div>
                    </div>
                </section>

                <section className={styles.howItWorks}>
                    <h3>How It Works</h3>
                    <div className={styles.steps}>
                        <div className={styles.step}>
                            <div className={styles.stepNumber}>1</div>
                            <h4>Start</h4>
                            <p>Enter a name. No email or password</p>
                        </div>
                        <div className={styles.step}>
                            <div className={styles.stepNumber}>2</div>
                            <h4>Find a Doctor</h4>
                            <p>Browse the sample doctors</p>
                        </div>
                        <div className={styles.step}>
                            <div className={styles.stepNumber}>3</div>
                            <h4>Book Appointment</h4>
                            <p>Select date and time that works for you</p>
                        </div>
                        <div className={styles.step}>
                            <div className={styles.stepNumber}>4</div>
                            <h4>See Updates</h4>
                            <p>Each change appears in your notifications</p>
                        </div>
                    </div>
                </section>
            </main>

            <footer className={styles.footer}>
                <div className={styles.footerContent}>
                    <div className={styles.footerSection}>
                        <h4>Health Appointments demo</h4>
                        <p>A student project. Not a real health service.</p>
                    </div>
                    <div className={styles.footerSection}>
                        <h4>Quick Links</h4>
                        <ul>
                            <li><Link href="/dashboard">Patient dashboard</Link></li>
                            <li><Link href="/doctors">Doctors</Link></li>
                            <li><Link href="/admin">Admin</Link></li>
                        </ul>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default Homepage;