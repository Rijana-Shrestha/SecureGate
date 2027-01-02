import "server-only";

import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_EMAIL = "SecureGate <noreply@rijanashrestha.com.np>";

export async function sendVerificationOTP(email: string, otp: string) {
  const { data, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "Your SecureGate email verification code",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif; font-size: 16px; line-height: 1.5; max-width: 600px; margin: auto; padding: 30px; color: #1a1a2e;">
        <h1 style="color: #1b3664; font-size: 28px; line-height: 1.2;">Verify your email</h1>
        <p>Thank you for registering with SecureGate.</p>
        <p>Use this code to verify your email address:</p>
        <div style="background: #f0f5fb; padding: 20px; text-align: center; border-radius: 8px; margin: 24px 0;">
          <h1 style="color: #1b3664; font-size: 28px; line-height: 1.2; letter-spacing: 10px; margin: 0;">${otp}</h1>
        </div>
        <p>This code expires in <strong>5 minutes</strong>.</p>
        <p>For your security, do not share this code with anyone.</p>
        <p>Regards,<br />SecureGate Security Team</p>
      </div>
    `,
  });

  if (error) {
    console.error("Resend email error:", error);
    throw new Error("Unable to send verification email.");
  }

  return data;
}

export async function sendAlreadyRegisteredEmail(email: string) {
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "You already have a SecureGate account",
    html: `
      <p>Someone, possibly you, tried to register with this email address.</p>
      <p>You already have an account, so no new one was created. Please sign in,
      or use "Forgot password" if you need to.</p>
      <p>If this was not you, you can ignore this message.</p>
    `,
  });

  if (error) {
    console.error("Account notice email error:", error);
    throw new Error("Unable to send verification email.");
  }
}

export async function sendLoginOTP(email: string, otp: string) {
  const { data, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "Your SecureGate sign-in code",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif; font-size: 16px; line-height: 1.5; max-width: 600px; margin: auto; padding: 30px; color: #1a1a2e;">
        <h1 style="color: #1b3664; font-size: 28px; line-height: 1.2;">Verify your sign-in</h1>
        <p>Use this one-time code to finish signing in to SecureGate:</p>
        <div style="background: #f0f5fb; padding: 20px; text-align: center; border-radius: 8px; margin: 24px 0;">
          <h1 style="color: #1b3664; font-size: 28px; line-height: 1.2; letter-spacing: 10px; margin: 0;">${otp}</h1>
        </div>
        <p>This code expires in <strong>5 minutes</strong>. If you did not try to sign in, you can ignore this email.</p>
        <p>For your security, do not share this code with anyone.</p>
        <p>Regards,<br />SecureGate Security Team</p>
      </div>
    `,
  });

  if (error) {
    console.error("Login OTP email error:", error);
    throw new Error("Unable to send login verification code.");
  }

  return data;
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  const { data, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "Reset your SecureGate password",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif; font-size: 16px; line-height: 1.5; max-width: 600px; margin: auto; padding: 30px; color: #1a1a2e;">
        <h1 style="color: #1b3664; font-size: 28px; line-height: 1.2;">Password Reset Request</h1>

        <p>We received a request to reset your SecureGate password.</p>

        <p>Click the button below to choose a new password:</p>

        <div style="text-align: center; margin: 30px 0;">
          <a
            href="${resetUrl}"
            style="background: #1b3664; color: white; padding: 14px 28px; font-size: 16px; line-height: 20px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;"
          >
            Reset Password
          </a>
        </div>

        <p>This link expires in <strong>15 minutes</strong>.</p>

        <p>If you did not request a password reset, you can safely ignore this email.</p>

        <p>For your security, never share this link with anyone.</p>

        <p>Regards,<br />SecureGate Security Team</p>
      </div>
    `,
  });

  if (error) {
    console.error("Password reset email error:", error);
    throw new Error("Unable to send password reset email.");
  }

  return data;
}

export async function sendSecurityAlert(email: string, event: string) {
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: `SecureGate security alert: ${event}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif; font-size: 16px; line-height: 1.5; max-width: 600px; margin: auto; padding: 30px; color: #1a1a2e;">
        <h1 style="color: #1b3664; font-size: 28px; line-height: 1.2;">${event}</h1>
        <p>We detected this activity on your SecureGate account at ${new Date().toUTCString()}.</p>
        <p>If you recognize this activity, no action is needed. If you do not, reset your password and review your active sessions immediately.</p>
        <p>For your security, never share your password or sign-in codes with anyone.</p>
        <p>Regards,<br />SecureGate Security Team</p>
      </div>
    `,
  });
  if (error) console.error("Security alert email error:", error);
}
