"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "../auth";
import { prisma } from "../db";
import { COMMON_TIMEZONES } from "../dates";

// ---------------------------------------------------------------------------
// Authentication and profile actions.
//
// Every action returns `{ error }` on failure rather than throwing, so forms
// can render the message inline via useActionState.
// ---------------------------------------------------------------------------

export type FormState = { error?: string; ok?: boolean };

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name.").max(60),
  email: z.string().trim().toLowerCase().email("That doesn't look like an email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  timezone: z.string().default("UTC"),
});

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    timezone: formData.get("timezone") || "UTC",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { name, email, password, timezone } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return { error: "An account with that email already exists. Try signing in." };
  }

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword(password),
      timezone: COMMON_TIMEZONES.includes(timezone) ? timezone : "UTC",
      // The streak row is created up front so every later write is a simple update.
      streak: { create: {} },
    },
  });

  await createSession(user.id);

  const next = String(formData.get("next") || "/");
  redirect(next.startsWith("/") ? next : "/");
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) return { error: "Enter your email and password." };

  const user = await prisma.user.findUnique({ where: { email } });
  // The same message for "no such user" and "wrong password" avoids leaking
  // which email addresses have accounts.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "That email and password don't match." };
  }

  // Backfill for accounts created before the streak row existed (e.g. seeds).
  await prisma.streak.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });

  await createSession(user.id);

  const next = String(formData.get("next") || "/");
  redirect(next.startsWith("/") ? next : "/");
}

export async function signOut() {
  await destroySession();
  redirect("/");
}

const profileSchema = z.object({
  name: z.string().trim().min(2).max(60),
  bio: z.string().trim().max(280),
  avatarEmoji: z.string().trim().min(1).max(8),
  timezone: z.string(),
  shareActivity: z.boolean(),
  dailyReminderHour: z.number().int().min(0).max(23).nullable(),
});

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const reminderRaw = String(formData.get("dailyReminderHour") ?? "");
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    bio: formData.get("bio") ?? "",
    avatarEmoji: formData.get("avatarEmoji") || "🕊️",
    timezone: formData.get("timezone") || "UTC",
    shareActivity: formData.get("shareActivity") === "on",
    dailyReminderHour: reminderRaw === "" || reminderRaw === "off" ? null : Number(reminderRaw),
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await prisma.user.update({
    where: { id: user.id },
    data: {
      ...parsed.data,
      timezone: COMMON_TIMEZONES.includes(parsed.data.timezone) ? parsed.data.timezone : "UTC",
    },
  });

  revalidatePath("/profile");
  return { ok: true };
}
