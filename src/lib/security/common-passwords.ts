const commonPasswords = [
  "password",
  "password123",
  "password1234",
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty",
  "qwerty123",
  "abc123",
  "111111",
  "000000",
  "123123",
  "iloveyou",
  "admin",
  "admin123",
  "letmein",
  "welcome",
  "welcome123",
  "monkey",
  "dragon",
  "football",
  "sunshine",
  "princess",
  "master",
  "login",
  "passw0rd",
  "Password1",
  "P@ssw0rd",
  "qwertyuiop",
];

const commonPasswordSet = new Set(
  commonPasswords.map((password) => password.toLowerCase()),
);

// Also catches decorated forms such as "P@ssw0rd2024!".
export function isCommonPassword(password: string): boolean {
  const lower = password.toLowerCase();
  const base = lower
    .replace(/[^a-z]+$/, "")
    .replace(/@/g, "a")
    .replace(/0/g, "o")
    .replace(/\$/g, "s");

  return commonPasswordSet.has(lower) || commonPasswordSet.has(base);
}
