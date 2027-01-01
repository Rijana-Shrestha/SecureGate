 SecureGate – Secure Authentication System

SecureGate is a web-based secure authentication system developed as part of the Advanced Cyber Security coursework. It demonstrates the design and implementation of security-focused authentication mechanisms, including user registration, email verification, password management and optional multi-factor authentication (MFA).

The system applies established security principles to help protect user accounts against common authentication threats while providing a straightforward user experience.

SETUP
1. npm install
2. Copy .env.example to .env and fill in every value, including both reCAPTCHA keys.
3. node scripts/build-blocklist.mjs   (downloads the full password blocklist)
4. npx prisma generate
5. npx prisma migrate deploy
6. npm run dev   then open http://localhost:3000

SECURITY RULES
Passwords: 15 to 128 characters, no composition rules, blocklist checked.
Login: 3 attempts, then blocked for 30 minutes. MFA: optional (skip, or enable later under MFA & Authenticator).
Sessions: 15 minutes idle, 24 hours maximum. Breached passwords must be changed.
Recovery codes: salted scrypt. Older codes must be regenerated.
Timing: node scripts/measure.mjs http://localhost:3000
CAPTCHA: image selection plus reCAPTCHA checkbox, verified on the server.
