#!/bin/bash
# glass-kit CI 1.0.0. Starts a local Supabase from supabase/migrations and writes .env.local for the tests.
# For GitHub's machines only: it replaces .env.local.
set -euo pipefail
[ "${CI:-}" = true ] || { echo "Run this only in CI: it would replace your .env.local." >&2; exit 1; }
npx --yes supabase@3.8.0 start --exclude studio,imgproxy,edge-runtime,logflare,vector,realtime,storage-api,mailpit
npx --yes supabase@3.8.0 status --output json > /tmp/supabase.json
node -e '
const s = JSON.parse(require("fs").readFileSync("/tmp/supabase.json"));
const key = s.PUBLISHABLE_KEY || s.ANON_KEY;
if (!s.API_URL || !key) { console.error("Fields found:", Object.keys(s).join(", ")); process.exit(1); }
require("fs").writeFileSync(".env.local", `NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}\n`);'
echo "Local Supabase is ready."
