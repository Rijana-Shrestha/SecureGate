import "server-only";

import { createHash, randomBytes, randomInt, randomUUID } from "crypto";
import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { prisma } from "../prisma";
import { captchaImages } from "./captcha-images";

const CAPTCHA_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const IMAGES_PER_CHALLENGE = 9;
const CORRECT_IMAGES = 3;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

// Random mirroring, tilt, crop, colour and noise, so a challenge image does not
// match its source file closely. This raises the cost of simple matching; it
// does not stop an image-recognition model.
async function distort(original: Buffer): Promise<Buffer> {
  const angle = (randomInt(2) ? 1 : -1) * (6 + randomInt(9));
  const mirrored = sharp(original).resize(300, 300, { fit: "cover" });
  if (randomInt(2)) mirrored.flop();

  const tilted = await sharp(await mirrored.toBuffer()).rotate(angle).toBuffer();
  const { width = 300, height = 300 } = await sharp(tilted).metadata();

  // Cut a random square from the middle, clear of the corners left by tilting.
  const size = 190 + randomInt(31);
  const cropped = await sharp(tilted)
    .extract({
      left: Math.floor((width - size) / 2) - 10 + randomInt(21),
      top: Math.floor((height - size) / 2) - 10 + randomInt(21),
      width: size,
      height: size,
    })
    .resize(200, 200)
    .modulate({
      brightness: 0.85 + randomInt(31) / 100,
      saturation: 0.6 + randomInt(81) / 100,
      hue: randomInt(41) - 20,
    })
    .toBuffer();

  const noise = Buffer.alloc(200 * 200 * 4);
  for (let i = 0; i < noise.length; i += 4) {
    noise.fill(randomInt(256), i, i + 3);
    noise[i + 3] = 45;
  }

  return sharp(cropped)
    .composite([{ input: noise, raw: { width: 200, height: 200, channels: 4 } }])
    .jpeg({ quality: 65 + randomInt(21) })
    .toBuffer();
}

function chooseRandomCategory(): string {
  // A category needs enough photos to fill the three correct squares.
  const categories = [...new Set(captchaImages.map((image) => image.category))].filter(
    (name) => captchaImages.filter((image) => image.category === name).length >= CORRECT_IMAGES,
  );

  return categories[randomInt(categories.length)];
}

export async function createCaptchaChallenge() {
  const category = chooseRandomCategory();

  const correctImages = shuffle(
    captchaImages.filter((image) => image.category === category),
  ).slice(0, CORRECT_IMAGES);

  const otherImages = shuffle(
    captchaImages.filter((image) => image.category !== category),
  ).slice(0, IMAGES_PER_CHALLENGE - CORRECT_IMAGES);

  // Fresh random IDs and inline data prevent image filenames from being exposed.
  const challengeImages = await Promise.all(
    shuffle([...correctImages, ...otherImages]).map(async (image) => {
      const original = await readFile(
        path.join(process.cwd(), "captcha-images", image.file),
      );

      const file = await distort(original);

      return {
        id: randomUUID(),
        category: image.category,
        src: `data:image/jpeg;base64,${file.toString("base64")}`,
      };
    }),
  );

  const token = randomBytes(32).toString("hex");

  const expiresAt = new Date(Date.now() + CAPTCHA_EXPIRY_MINUTES * 60 * 1000);

  await prisma.captchaChallenge.create({
    data: {
      tokenHash: hashToken(token),
      expectedImageIds: challengeImages
        .filter((image) => image.category === category)
        .map((image) => image.id),
      expiresAt,
    },
  });

  return {
    token,
    instruction: `Select all images containing ${category}.`,
    images: challengeImages.map(({ id, src }) => ({ id, src })),
    expiresAt,
  };
}

export async function verifyCaptchaChallenge(
  token: string,
  selectedImageIds: string[],
  consume = true, // false = the "Verify" button, true = registration
): Promise<boolean> {
  if (
    !/^[a-f0-9]{64}$/.test(token) ||
    !Array.isArray(selectedImageIds) ||
    selectedImageIds.length !== CORRECT_IMAGES ||
    selectedImageIds.some((id) => typeof id !== "string") ||
    new Set(selectedImageIds).size !== selectedImageIds.length
  ) {
    return false;
  }

  const tokenHash = hashToken(token);

  return prisma.$transaction(async (tx) => {
    const challenge = await tx.captchaChallenge.findUnique({
      where: { tokenHash },
    });

    if (!challenge) return false;

    const now = new Date();

    if (
      challenge.usedAt ||
      challenge.expiresAt <= now ||
      (consume && !challenge.verifiedAt) ||
      challenge.attempts >= MAX_ATTEMPTS
    ) {
      return false;
    }

    const expected = new Set(challenge.expectedImageIds);
    const selected = new Set(selectedImageIds);

    const correct =
      expected.size === selected.size &&
      [...expected].every((id) => selected.has(id));

    if (!correct) {
      await tx.captchaChallenge.updateMany({
        where: {
          id: challenge.id,
          usedAt: null,
          attempts: { lt: MAX_ATTEMPTS },
          expiresAt: { gt: now },
        },
        data: {
          attempts: { increment: 1 },
          usedAt: now, // one guess per image set
        },
      });
      return false;
    }

    // Atomically consume the challenge so concurrent requests cannot reuse it.
    const consumed = await tx.captchaChallenge.updateMany({
      where: {
        id: challenge.id,
        usedAt: null,
        attempts: { lt: MAX_ATTEMPTS },
        expiresAt: { gt: new Date() },
      },
      data: {
        ...(consume ? { usedAt: new Date() } : { verifiedAt: new Date() }),
      },
    });

    return consumed.count === 1;
  });
}
