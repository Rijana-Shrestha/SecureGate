export type CaptchaCategory = "cats" | "dogs" | "bicycles";

export type CaptchaImage = {
  category: CaptchaCategory;
  file: string;
};

const prefixes = { cats: "cat", dogs: "dog", bicycles: "bicycle" } as const;

export const captchaImages: CaptchaImage[] = (
  Object.keys(prefixes) as CaptchaCategory[]
).flatMap((category) =>
  Array.from({ length: 6 }, (_, i) => ({
    category,
    file: `${prefixes[category]}-0${i + 1}.jpg`,
  })),
);
