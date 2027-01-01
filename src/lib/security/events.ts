// Every audit event the dashboard can display: [label, category, outcome].
export const EVENTS: Record<string, [string, string, "success" | "failed" | "blocked"]> = {
  REGISTRATION_STARTED: ["Registration started", "Registration", "success"],
  ACCOUNT_CREATED: ["Account created", "Registration", "success"],
  CAPTCHA_FAILED: ["CAPTCHA failed", "Registration", "failed"],
  LOGIN_SUCCESS: ["Successful sign-in", "Login", "success"],
  NEW_DEVICE_LOGIN: ["Sign-in from a new device", "Login", "success"],
  LOGIN_FAILED: ["Failed sign-in (wrong password)", "Login", "failed"],
  LOGIN_BLOCKED: ["Sign-in blocked by rate limit", "Security", "blocked"],
  MFA_FAILED: ["Wrong or reused MFA code", "MFA", "failed"],
  ACCOUNT_LOCKED: ["Account locked after repeated wrong passwords", "Security", "blocked"],
  PASSWORD_BREACHED: ["Your password is vulnerable, please change it", "Security", "blocked"],
  LOGOUT: ["Signed out", "Sessions", "success"],
  SESSION_REVOKED: ["Session revoked", "Sessions", "success"],
  SESSIONS_REVOKED: ["Signed out of other devices", "Sessions", "success"],
  RECOVERY_CODE_USED: ["Recovery code used", "Recovery", "success"],
  RECOVERY_CODES_REGENERATED: ["Recovery codes regenerated", "Recovery", "success"],
  AUTHENTICATOR_REPLACED: ["Authenticator replaced", "MFA", "success"],
  PASSWORD_CHANGED: ["Password changed", "Password", "success"],
  PASSWORD_RESET: ["Password reset", "Password", "success"],
  USERNAME_CHANGED: ["Username changed", "Account", "success"],
  ACTIVITY_REVIEWED: ["Security activity reviewed", "Security", "success"],
};

// These always send an email; users cannot switch them off.
export const ALERT_EVENTS = new Set([
  "NEW_DEVICE_LOGIN",
  "ACCOUNT_LOCKED",
  "PASSWORD_BREACHED",
  "PASSWORD_CHANGED",
  "PASSWORD_RESET",
  "RECOVERY_CODE_USED",
  "RECOVERY_CODES_REGENERATED",
  "AUTHENTICATOR_REPLACED",
  "USERNAME_CHANGED",
]);

export const FAILED_EVENTS = ["LOGIN_FAILED", "LOGIN_BLOCKED", "MFA_FAILED"];

export const eventLabel = (type: string) => EVENTS[type]?.[0] ?? type;
