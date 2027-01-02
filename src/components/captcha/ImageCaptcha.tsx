"use client";

import Image from "next/image";
import Script from "next/script";

const STATUS = {
  idle: ["Not verified", "Please complete the verification.", "text-slate-600"],
  verifying: [
    "Verifying",
    "Please wait while we verify your selection.",
    "text-blue-700",
  ],
  verified: ["Verified", "Verification successful.", "text-green-700"],
  failed: [
    "Verification failed",
    "Verification unsuccessful. Please try again.",
    "text-red-600",
  ],
  expired: [
    "Expired",
    "Your verification expired. Please verify again.",
    "text-amber-700",
  ],
} as const;
type Widget = {
  render: (el: HTMLElement, o: object) => number;
  getResponse: (id: number) => string;
  reset: (id: number) => void;
};
import { useCallback, useEffect, useRef, useState } from "react";

type CaptchaImage = {
  id: string;
  src: string;
};

type CaptchaChallenge = {
  token: string;
  instruction: string;
  images: CaptchaImage[];
  expiresAt: string;
};

type ImageCaptchaProps = {
  onSubmit: (
    data: { token: string; selectedImageIds: string[] } | null,
  ) => void;
  disabled?: boolean;
};

export default function ImageCaptcha({
  onSubmit,
  disabled = false,
}: ImageCaptchaProps) {
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [status, setStatus] = useState<keyof typeof STATUS>("idle");
  const [isVerifying, setIsVerifying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<number | null>(null);
  const verificationLock = useRef(false);
  const initialLoadStarted = useRef(false);
  const report = useRef(onSubmit);
  useEffect(() => {
    report.current = onSubmit;
  });
  const api = () =>
    (
      window as unknown as {
        grecaptcha?: Widget & { ready: (f: () => void) => void };
      }
    ).grecaptcha;
  const expire = useCallback(() => {
    setStatus("expired");
    report.current(null);
  }, []);
  const renderWidget = () =>
    api()?.ready(() => {
      if (box.current && !box.current.hasChildNodes()) {
        widget.current = api()!.render(box.current, {
          sitekey: process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
          "expired-callback": expire,
        });
      }
    });

  const loadChallenge = useCallback(async (preserveStatus = false) => {
    verificationLock.current = false;
    setIsVerifying(false);
    if (!preserveStatus) setStatus("idle");
    report.current(null);
    if (widget.current !== null) api()?.reset(widget.current);
    setLoading(true);
    setError("");
    setSelectedImages([]);
    setChallenge(null);

    try {
      const response = await fetch("/api/captcha", {
        method: "GET",
        cache: "no-store",
      });

      if (response.status === 429) {
        setError("Too many CAPTCHA requests. Please wait before trying again.");
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load CAPTCHA. Please try again.");
      }

      const data: CaptchaChallenge = await response.json();

      setChallenge(data);
    } catch {
      setError("Unable to load CAPTCHA. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    void loadChallenge();
  }, [loadChallenge]);

  useEffect(() => {
    if (!challenge) return;
    const timer = setTimeout(
      expire,
      Math.max(0, Date.parse(challenge.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [challenge, expire]);

  function toggleImage(imageId: string) {
    setSelectedImages((previous) =>
      previous.includes(imageId)
        ? previous.filter((id) => id !== imageId)
        : [...previous, imageId],
    );
  }

  async function handleSubmit() {
    if (
      !challenge ||
      selectedImages.length !== 3 ||
      disabled ||
      isVerifying ||
      status === "verified" ||
      status === "expired" ||
      verificationLock.current
    ) {
      return;
    }

    verificationLock.current = true;
    setIsVerifying(true);
    setStatus("verifying");
    const id = widget.current;
    const selection = {
      token: challenge.token,
      selectedImageIds: selectedImages,
    };
    let ok = false;

    try {
      const res = await fetch("/api/captcha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...selection,
          recaptcha: id === null ? "" : api()?.getResponse(id),
        }),
      }).catch(() => null);
      const result = res?.ok ? await res.json().catch(() => null) : null;
      ok = result?.verified === true;
      setStatus(ok ? "verified" : "failed");
      onSubmit(ok ? selection : null);
      if (!ok) void loadChallenge(true);
    } finally {
      setIsVerifying(false);
      if (!ok) verificationLock.current = false;
    }
  }

  return (
    <section className="w-full space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Security Verification
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Complete the image challenge below.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadChallenge()}
          disabled={loading || disabled || isVerifying}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <Script
        src="https://www.google.com/recaptcha/api.js?render=explicit"
        onReady={renderWidget}
      />

      {loading && (
        <>
          <div className="h-16 animate-pulse rounded-lg bg-blue-50" />
          <div
            aria-hidden="true"
            className="mx-auto grid w-full max-w-[330px] grid-cols-3 gap-2"
          >
            {Array.from({ length: 9 }, (_, i) => (
              <div
                key={i}
                className="aspect-square animate-pulse rounded-lg bg-gray-100"
              />
            ))}
          </div>
          <p role="status" className="sr-only">
            Loading CAPTCHA...
          </p>
        </>
      )}

      {error && (
        <div className="space-y-3 text-center">
          <p className="text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => void loadChallenge()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      )}

      {challenge && !loading && (
        <>
          <div className="rounded-lg bg-blue-50 p-3">
            <p className="text-sm font-medium text-blue-900">
              {challenge.instruction}
            </p>
            <p className="mt-1 text-xs text-blue-700">
              Select all matching images.
            </p>
          </div>

          <div
            role="group"
            aria-label="CAPTCHA image selection"
            className="mx-auto grid max-w-[330px] grid-cols-3 gap-2"
          >
            {challenge.images.map((image, index) => {
              const isSelected = selectedImages.includes(image.id);

              return (
                <button
                  key={image.id}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`Image ${index + 1}`}
                  onClick={() => toggleImage(image.id)}
                  disabled={
                    disabled ||
                    isVerifying ||
                    status === "verified" ||
                    status === "expired"
                  }
                  className={`relative aspect-square overflow-hidden rounded-lg border-2 transition ${
                    isSelected
                      ? "border-blue-600 ring-2 ring-blue-200"
                      : "border-transparent hover:border-gray-300"
                  } disabled:cursor-not-allowed`}
                >
                  <Image
                    src={image.src}
                    alt="CAPTCHA selection"
                    fill
                    unoptimized
                    sizes="(max-width: 480px) 30vw, 160px"
                    className="object-cover"
                  />

                  {isSelected && (
                    <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div ref={box} className="min-h-[78px]" />
      <p role="status" className={`text-sm ${STATUS[status][2]}`}>
        <strong>{STATUS[status][0]}.</strong> {STATUS[status][1]}
      </p>

      {challenge && !loading && (
        <>
          <p className="text-sm text-gray-500">
            Selected: {selectedImages.length} / 3
          </p>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={
              selectedImages.length !== 3 ||
              disabled ||
              isVerifying ||
              status === "verified" ||
              status === "expired"
            }
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isVerifying ? "Verifying..." : "Verify"}
          </button>
        </>
      )}
    </section>
  );
}
