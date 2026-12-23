import { z } from "zod";

const text = (label, max = 200) =>
  z
    .string({ message: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const loginSchema = z.object({
  email: text("Email"),
  password: z.string({ message: "Password is required" }),
});

export const registerSchema = z.object({
  name: text("Name"),
  email: z.string({ message: "Email is required" }).trim().toLowerCase().email("Enter a valid email"),
  // bcrypt only uses the first 72 bytes
  password: z
    .string({ message: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
  role: z.enum(["student", "trainer"], { message: "Invalid role" }),
  inviteToken: z.string().optional(),
});

export const questionSchema = z
  .object({
    question: text("Question", 2000),
    options: z.array(text("Option", 500)).min(2, "Add at least two options").max(6),
    correctIndex: z.number().int().min(0),
    subject: text("Subject"),
    topic: text("Topic"),
    severity: z.enum(["easy", "medium", "hard"]),
  })
  .refine((q) => q.correctIndex < q.options.length, "Choose the correct option");

export const examSchema = z.object({
  adaptive:z.boolean().optional(),
  practice: z.boolean().optional(),
  startTime: z.coerce.date({ message: "Invalid start time" }).optional(),
  durationMinutes: z
    .number({ message: "Invalid duration" })
    .int()
    .min(1, "Allow at least one minute")
    .max(1440, "Duration can't be longer than a day")
    .optional(),
  title: text("Title"),
  questionIds: z
    .array(objectId)
    .min(1, "Select at least one question")
    .transform((ids) => [...new Set(ids)]),
  expiryTime: z.coerce
    .date({ message: "Invalid expiry time" })
    .refine((d) => d > new Date(), "Expiry time must be in the future"),
}).refine((e) => !e.startTime || e.startTime < e.expiryTime, "The exam must open before it closes");

export const answersSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0)),
});

export const attemptSchema = answersSchema.extend({ examId: objectId });
