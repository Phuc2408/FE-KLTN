/**
 * The profile's password card. "Change password" in the account menu opens it,
 * so changing a password one remembers never detours through the email reset.
 */
export const PASSWORD_SECTION_ID = "password";
export const PASSWORD_SECTION_HREF = `/profile#${PASSWORD_SECTION_ID}`;

/** Scrolls the password card into view and puts the cursor in its first field. */
export function revealPasswordSection() {
    const section = document.getElementById(PASSWORD_SECTION_ID);
    if (!section) return false;
    section.scrollIntoView?.({ block: "start", behavior: "smooth" });
    section.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    return true;
}
