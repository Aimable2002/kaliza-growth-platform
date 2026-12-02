// Public browser configuration is supplied by the project owner through .environment
// locally and Netlify environment variables in deployed environments.
export const SUPABASE_URL = import.meta.env["VITE_SUPABASE_URL"];
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  console.warn(
    "Kaliza Supabase browser configuration is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
  );
}
