import { NextResponse } from "next/server"
import { Resend } from "resend"

const LIMITS = { name: 100, email: 254, message: 5000 }

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

const readField = (value: unknown, limit: number) => {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed && trimmed.length <= limit ? trimmed : null
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const name = readField(body?.name, LIMITS.name)?.replace(/[\r\n]+/g, " ")
  const email = readField(body?.email, LIMITS.email)
  const message = readField(body?.message, LIMITS.message)

  if (!name || !email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ message: "Please fill in all fields with valid values" }, { status: 400 })
  }

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set")
    return NextResponse.json({ message: "Failed to send email" }, { status: 500 })
  }

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from: "Portfolio Contact <onboarding@resend.dev>",
      to: "ajeetsi8395@gmail.com",
      replyTo: email,
      subject: `New message from ${name} - Portfolio Contact Form`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">New Contact Form Submission</h2>
          <div style="background: #f9fafb; padding: 1.5rem; border-radius: 0.5rem; margin-top: 1rem;">
            <p><strong>Name:</strong> ${escapeHtml(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Message:</strong></p>
            <div style="background: white; padding: 1rem; border-radius: 0.25rem; margin-top: 0.5rem;">
              <p style="white-space: pre-line;">${escapeHtml(message)}</p>
            </div>
          </div>
          <p style="margin-top: 1.5rem; color: #6b7280; font-size: 0.875rem;">
            This email was sent from your portfolio contact form.
          </p>
        </div>
      `,
      text: `New message from ${name} (${email}):\n\n${message}`,
    })

    if (error) throw new Error(error.message)

    return NextResponse.json({ message: "Email sent successfully" })
  } catch (error) {
    console.error("Error sending email:", error)
    return NextResponse.json({ message: "Failed to send email" }, { status: 500 })
  }
}
