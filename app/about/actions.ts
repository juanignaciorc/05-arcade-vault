"use server";

import { Resend } from "resend";
import { parseContact, type ContactState } from "@/lib/contact";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const REQUIRED_ENV = [
  "RESEND_API_KEY",
  "CONTACT_FROM_EMAIL",
  "CONTACT_TO_EMAIL",
] as const;

// Control characters plus Unicode line/paragraph separators, kept out of the subject.
const CONTROL_CHARS = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

export async function sendContactMessage(
  prevState: ContactState,
  formData: FormData,
): Promise<ContactState> {
  // Honeypot: people never see this field. Fake a success so bots don't retry.
  const website = formData.get("website");
  if (website !== null && website !== "") {
    const name = formData.get("name");
    return { status: "success", name: typeof name === "string" ? name : "" };
  }

  const input = parseContact(formData);
  if (!input) return { status: "error", reason: "validation" };

  // SPEC 19: per-IP limit, checked before spending any Resend quota.
  if (!(await rateLimit("contact_ip", await clientIp()))) {
    return { status: "error", reason: "rate" };
  }

  const {
    RESEND_API_KEY: apiKey,
    CONTACT_FROM_EMAIL: from,
    CONTACT_TO_EMAIL: to,
  } = process.env;
  if (!apiKey || !from || !to) {
    const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
    console.error(
      `[contact] Missing environment variables: ${missing.join(", ")}`,
    );
    return { status: "error", reason: "send" };
  }

  // Log only error names: messages may include the API key or form data.
  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: input.email,
      subject: `[Arcade Vault] Nuevo mensaje de ${input.name.replace(CONTROL_CHARS, " ")}`,
      text: `Nombre: ${input.name}\nCorreo: ${input.email}\n\n${input.message}`,
    });

    if (error) {
      console.error(`[contact] Resend error: ${error.name}`);
      return { status: "error", reason: "send" };
    }
  } catch (error) {
    console.error(
      `[contact] Unexpected error: ${error instanceof Error ? error.name : "unknown"}`,
    );
    return { status: "error", reason: "send" };
  }

  return { status: "success", name: input.name };
}
