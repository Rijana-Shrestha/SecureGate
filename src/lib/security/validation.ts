import { z } from "zod";
import { containsIdentity } from "./password-strength";
import { passwordSchema } from "./password";

// Username validation
export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must contain at least 3 characters.")
  .max(30, "Username cannot exceed 30 characters.")
  .regex(
    /^[a-zA-Z0-9_]+$/,
    "Username can only contain letters, numbers and underscores.",
  )
  .refine(
    (name) => !["admin", "administrator", "root", "system", "support", "securegate"].includes(name.toLowerCase()),
    "This username is reserved.",
  );

// Email validation and normalisation
export const emailSchema = z
  .string()
  .trim()
  .email("Please enter a valid email address.")
  .max(254, "Email address is too long.")
  .transform((email) => email.toLowerCase());

// Combined registration validation
export const registrationSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
}).refine((d) => !containsIdentity(d.password, [d.username, d.email]), {
  path: ["password"],
  message: "Password must not contain your username or email.",
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
