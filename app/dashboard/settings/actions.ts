"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dashboard";

export type PreferenceState = {
  error?: string;
  message?: string;
};

const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim();

export async function savePreferences(
  _: PreferenceState,
  formData: FormData,
): Promise<PreferenceState> {
  const { userId } = await requireUser();
  const timeZone = field(formData, "timeZone");
  const dateFormat = field(formData, "dateFormat");
  const timeFormat = field(formData, "timeFormat");

  if (
    !["DD MMM YYYY", "DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].includes(
      dateFormat,
    )
  ) {
    return { error: "Choose a valid date format." };
  }
  if (!["12H", "24H"].includes(timeFormat)) {
    return { error: "Choose a valid time format." };
  }
  if (timeZone.length > 100) {
    return { error: "Choose a valid time zone." };
  }

  if (timeZone) {
    try {
      new Intl.DateTimeFormat("en", { timeZone }).format(new Date());
    } catch (error) {
      if (error instanceof RangeError) {
        return { error: "Choose a valid time zone." };
      }
      throw error;
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { timeZone: timeZone || null, dateFormat, timeFormat },
  });
  revalidatePath("/dashboard", "layout");
  return { message: "Preferences saved." };
}
