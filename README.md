# SecureGate – Secure Authentication System

SecureGate is a web-based secure authentication system developed as part of the Advanced Cyber Security coursework. It demonstrates the design and implementation of security-focused authentication mechanisms, including user registration, email verification, password management and optional multi-factor authentication (MFA).

The system applies established security principles to help protect user accounts against common authentication threats while providing a straightforward user experience.

## 1. Key Features

- **Secure User Registration:** Supports account registration with email verification and an MFA setup step that can be skipped.
- **Password Strength Assessment:** Evaluates password strength and provides feedback during password creation.
- **Password Security:** Enforces password validation rules, rejects common passwords and prevents reuse of previous passwords.
- **Password Hashing:** Uses Argon2id to securely hash user passwords rather than storing plaintext passwords.
- **CAPTCHA:** Combines a Google reCAPTCHA v2 checkbox with an image-selection CAPTCHA to help protect registration against automated submissions.
- **Email Verification:** Uses time-limited, six-digit one-time passwords (OTPs) delivered through email.
- **Multi-Factor Authentication:** Users can enable authenticator-app TOTP at registration or later. Without it, sign-in requires an emailed one-time code.
- **Recovery Codes:** Generates single-use recovery codes to support account recovery when an authenticator is unavailable.
- **Password Reset:** Provides a password-reset process using time-limited, single-use reset tokens.
- **Session Security:** Uses cryptographically generated opaque session tokens, with SHA-256 hashes stored in the database.
- **Strong Password Suggestions:** Generates random passwords in the browser with the Web Crypto API at registration, password change and reset.
- **Security Dashboard:** Security score, activity charts, login history, audit logs, active-session revocation, authenticator replacement, recovery-code management and username changes.
- **Security Alerts:** Emails the account owner about new-device sign-ins and sensitive changes.
- **Database Integration:** Uses Prisma ORM to interact with a PostgreSQL database.

## 2. Technology Stack

| Component                    | Technology                            |
| ---------------------------- | ------------------------------------- |
| Frontend                     | Next.js, React, TypeScript            |
| Backend                      | Next.js App Router and Route Handlers |
| Database                     | PostgreSQL                            |
| ORM                          | Prisma                                |
| Password Hashing             | Argon2id                              |
| Password Strength Assessment | zxcvbn                                |
| Multi-Factor Authentication  | Time-based One-Time Password (TOTP)   |
| Email Delivery               | Resend                                |
| CAPTCHA                      | reCAPTCHA v2 and image selection      |
| Session Management           | Opaque database-backed sessions       |
| Deployment                   | Vercel                                |

## 3. Prerequisites

Before installing SecureGate, ensure that the following are available:

- **Node.js:** A version compatible with the project dependencies.
- **npm:** Node.js package manager.
- **PostgreSQL:** A running PostgreSQL database.
- **Git:** Required to clone the repository.

## 4. Installation

### Step 1: Clone the repository

```bash
git clone https://github.com/Rijana-Shrestha/SecureGate.git
```

### Step 2: Navigate to the project directory

```bash
cd SecureGate
```

### Step 3: Install dependencies

```bash
npm install
```

## 5. Environment Configuration

SecureGate uses environment variables to configure database connectivity, email delivery and cryptographic security.

### Step 1: Create the environment file

Copy the example environment file:

```bash
cp .env.example .env
```

On Windows, you can also manually copy `.env.example` and rename the copy to `.env`.

### Step 2: Configure the required environment variables

Open `.env` and provide the appropriate values:

| Variable              | Description                                                                          |
| --------------------- | ------------------------------------------------------------------------------------ |
| `APP_URL`             | Base URL of the application. Use `http://localhost:3000` for local development.      |
| `DATABASE_URL`        | PostgreSQL database connection string.                                               |
| `DATABASE_URL_POOLED` | Pooled PostgreSQL connection string, where required by the deployment configuration. |
| `RESEND_API_KEY`      | API key used by Resend for email delivery.                                           |
| `EMAIL_OTP_SECRET`    | Secret used to generate HMAC-SHA256 hashes of email verification OTPs.               |
| `MFA_ENCRYPTION_KEY`  | Base64-encoded encryption key used to protect stored MFA secrets.                    |
| `NODE_ENV`            | Application environment, such as `development` or `production`.                      |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Google reCAPTCHA v2 checkbox site key (required for registration). |
| `RECAPTCHA_SECRET_KEY` | Matching reCAPTCHA secret key. Without it, registration is refused. |

### Step 3: Generate the security secrets

SecureGate requires two independently generated cryptographic secrets. Generate them locally using Node.js.

**Generate `EMAIL_OTP_SECRET`**

Run:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

This generates a 64-character hexadecimal secret. Copy the generated value into `.env`:

```env
EMAIL_OTP_SECRET="your_generated_secret"
```

**Generate `MFA_ENCRYPTION_KEY`**

Run:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

This generates a Base64-encoded 32-byte encryption key. Copy the generated value into `.env`:

```env
MFA_ENCRYPTION_KEY="your_generated_key"
```

### Important Security Considerations

- Generate your own cryptographically secure secrets rather than reusing example values.
- Never commit `.env`, `.env.local` or other files containing actual credentials to version control.
- Keep production secrets separate from development secrets.
- Protect and securely back up the `MFA_ENCRYPTION_KEY`. Existing encrypted MFA secrets depend on this key. Changing it without a secure key-rotation and data-re-encryption process can make existing MFA secrets unreadable.
- Obtain the Resend API key from your Resend account.
- Ensure the PostgreSQL connection strings point to an accessible database.

### Step 4: Password blocklist

`data/common-passwords.txt` is included. To rebuild it from SecLists, run `node scripts/build-blocklist.mjs`.

## 6. Database Setup

SecureGate uses PostgreSQL with Prisma ORM for database access and schema management.

Ensure that PostgreSQL is running and that the database connection details in `.env` are correct.

### Step 1: Generate Prisma Client

```bash
npx prisma generate
```

### Step 2: Apply database migrations

```bash
npx prisma migrate deploy
```

This applies the existing database migrations to the configured database.

Ensure that the database is accessible before proceeding.

## 7. Running the Application

Start the development server:

```bash
npm run dev
```

Once the server starts, open the following address in your browser:

http://localhost:3000

The application should now be accessible locally.

## 8. Production Build

To verify that the application can be built for production, run:

```bash
npm run build
```

After a successful build, the production server can be started using:

```bash
npm run start
```

## 9. Security Considerations

SecureGate incorporates several complementary security mechanisms to strengthen authentication and protect sensitive information:

- **Password Protection:** Passwords are hashed using Argon2id rather than stored in plaintext.
- **Password Policy Enforcement:** Password validation, common-password rejection and password-history checks help reduce password-related risks.
- **Password Strength Assessment:** The zxcvbn-based strength assessment provides feedback to help users choose stronger passwords.
- **Email OTP Protection:** Verification codes are time-limited, and request limits help mitigate automated abuse.
- **MFA Secret Protection:** Authenticator secrets are encrypted using AES-256-GCM.
- **Multi-Factor Authentication:** Password authentication combined with authenticator-app-based TOTP verification provides two distinct authentication factors.
- **Recovery Code Protection:** Recovery codes are stored as hashes and designed for single use.
- **CAPTCHA Protection:** Image-selection challenges help reduce automated registration attempts.
- **Session Protection:** Cryptographically random 32-byte session tokens are generated, while their SHA-256 hashes are stored in the database. Session cookies use HttpOnly and Secure attributes in production.
- **Password Reset Protection:** Reset tokens are time-limited and stored as hashes rather than plaintext tokens.
- **Environment Security:** Sensitive configuration values are stored in environment variables rather than hard-coded into application source files.

Together, these controls demonstrate the application of defence-in-depth principles to authentication system design.

### Password expiry

SecureGate deliberately does not force periodic password changes. NIST SP 800-63B-4 states that verifiers shall not require periodic changes, but shall force a change when there is evidence of compromise. Frequency of change is instead handled by showing the password's age, alerting on suspicious activity, offering reset and change at any time, and blocking reuse of the current and five previous passwords.

Reference: NIST (2025) *Digital Identity Guidelines: Authentication and Authenticator Management* (SP 800-63B-4). Available at: https://pages.nist.gov/800-63-4/sp800-63b.html

## CAPTCHA photos and hosting

- Add photos to `captcha-images/` as `<category>-<number>.jpg` (cat, dog, bicycle, bus, traffic-light, electric-pole). Use at least 3 per category; a photo must show only one of these things.
- Rate limits use the visitor's address. Vercel sets it safely. When self-hosting, run the app behind a reverse proxy that appends the real address to `X-Forwarded-For`.

## 10. Live Deployment

SecureGate is deployed using Vercel.

- **Live Application:** https://securegate.rijanashrestha.com.np/
- **Source Code Repository:** https://github.com/Rijana-Shrestha/SecureGate

## 11. Academic Context

SecureGate was developed as part of the Advanced Cyber Security coursework. The project demonstrates the practical application of secure authentication principles, password security mechanisms, email verification, CAPTCHA protection, session management and multi-factor authentication in a modern web application.

The implementation aims to illustrate how multiple complementary security controls can be integrated to improve the security and reliability of an authentication system.
