import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { db: { schema: 'health' } },
);

// Awaits a Supabase call for at most 8 seconds. `down` means the database could not be reached.
export async function ask(request) {
    let timer;
    try {
        const res = await Promise.race([request, new Promise((_, reject) => { timer = setTimeout(reject, 8000); })]);
        const { data, error } = res;
        const status = res.status ?? error?.status;
        const down = !!error && (error.name === 'AuthRetryableFetchError' || status === 0 || status >= 500);
        return { data, error, down };
    } catch {
        return { data: null, error: {}, down: true };
    } finally {
        clearTimeout(timer);
    }
}

// Only P0001 messages are written for users.
export const plain = (error) =>
    error.code === 'P0001' ? error.message : 'That did not work. Check the details and try again.';
