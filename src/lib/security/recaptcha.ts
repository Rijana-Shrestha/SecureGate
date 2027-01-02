import "server-only";

// Fails closed: missing keys, errors or an exhausted quota all mean "not verified".
export async function verifyRecaptcha(token: unknown) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret || typeof token !== "string" || !token) return false;
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    return (
      data.success === true && !/over free quota/i.test(JSON.stringify(data))
    );
  } catch {
    return false;
  }
}
