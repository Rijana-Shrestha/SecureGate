import "server-only";

import { readdirSync } from "fs";
import path from "path";

// To add photos, put files named <category>-<number>.jpg in captcha-images/.
// A photo must show only one of these things, or the answer is unclear.
const LABELS: Record<string, string> = {
  cat: "cats",
  dog: "dogs",
  bicycle: "bicycles",
  bus: "buses",
  "traffic-light": "traffic lights",
  "electric-pole": "electric poles",
};

export type CaptchaImage = { category: string; file: string };

export const captchaImages: CaptchaImage[] = readdirSync(
  path.join(process.cwd(), "captcha-images"),
).flatMap((file) => {
  const name = /^([a-z-]+)-\d+\.jpe?g$/.exec(file)?.[1];
  return name && LABELS[name] ? [{ category: LABELS[name], file }] : [];
});
