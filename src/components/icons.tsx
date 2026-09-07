/**
 * Brand marks that lucide-react does not ship. Everything else in the app
 * uses lucide directly so icon weight and sizing stay consistent.
 */
export const GoogleLogo = ({ className = "size-[18px]" }) => (
    <svg className={className} viewBox="0 0 48 48" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6 1.54 7.38 2.83l5.02-4.9C33.64 4.1 29.27 2 24 2 14.9 2 7.13 7.16 3.66 14.5l6.54 5.08C12 13.52 17.45 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.5 24.5c0-1.56-.14-3.05-.4-4.5H24v8.51h12.7c-.55 2.99-2.21 5.52-4.7 7.21l7.2 5.59C43.6 37.9 46.5 31.86 46.5 24.5z" />
        <path fill="#FBBC05" d="M10.2 19.58 3.66 14.5C2.2 17.4 1.5 20.62 1.5 24c0 3.32.68 6.48 2.13 9.34l6.65-5.17C9.6 26.4 9 25.25 9 24s.6-2.4 1.2-4.42z" />
        <path fill="#34A853" d="M24 46c6.48 0 11.93-2.14 15.91-5.98l-7.2-5.59C30.3 36.25 27.53 37.5 24 37.5c-6.55 0-12-4.02-13.8-9.92l-6.55 5.17C7.13 40.84 14.9 46 24 46z" />
    </svg>
);
