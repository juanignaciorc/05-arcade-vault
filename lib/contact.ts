// Types, limits and validation for the contact form (/about).

export interface ContactInput {
  name: string;
  email: string;
  message: string;
}

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "error"; reason: "validation" | "send" | "rate" };

export const CONTACT_LIMITS = { name: 80, email: 254, message: 2000 } as const;

export const INITIAL_CONTACT_STATE: ContactState = { status: "idle" };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns the trimmed fields, or null if any of them is invalid. Never truncates. */
export function parseContact(formData: FormData): ContactInput | null {
  const rawName = formData.get("name");
  const rawEmail = formData.get("email");
  const rawMessage = formData.get("message");

  if (
    typeof rawName !== "string" ||
    typeof rawEmail !== "string" ||
    typeof rawMessage !== "string"
  ) {
    return null;
  }

  const name = rawName.trim();
  const email = rawEmail.trim();
  const message = rawMessage.trim();

  if (!name || !email || !message) return null;
  if (
    name.length > CONTACT_LIMITS.name ||
    email.length > CONTACT_LIMITS.email ||
    message.length > CONTACT_LIMITS.message
  ) {
    return null;
  }
  if (!EMAIL_PATTERN.test(email)) return null;

  return { name, email, message };
}
