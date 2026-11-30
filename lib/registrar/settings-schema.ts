import { z } from "zod";

const timeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, "Enter a time");

export const officeHoursDaySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: timeSchema,
  endTime: timeSchema,
  slotMinutes: z.number().int().min(10).max(120),
  maxPerSlot: z.number().int().min(1).max(50),
  isActive: z.boolean(),
});

export const officeHoursSchema = z
  .array(officeHoursDaySchema)
  .length(7)
  .superRefine((days, context) => {
    const seen = new Set<number>();

    days.forEach((day, index) => {
      if (seen.has(day.dayOfWeek)) {
        context.addIssue({
          code: "custom",
          message: "Each weekday must appear once.",
          path: [index, "dayOfWeek"],
        });
      }
      seen.add(day.dayOfWeek);

      if (day.isActive && day.endTime <= day.startTime) {
        context.addIssue({
          code: "custom",
          message: "Closing time must be after opening time.",
          path: [index, "endTime"],
        });
      }
    });
  });

export const officeProfileSchema = z.object({
  schoolName: z.string().trim().min(2).max(80),
  officeName: z.string().trim().min(2).max(80),
  email: z.string().trim().email("Enter a valid office email.").max(120),
  location: z.string().trim().min(2).max(120),
});

export const closedDatesSchema = z
  .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"))
  .max(60);

export type OfficeHoursInput = z.infer<typeof officeHoursSchema>;
export type OfficeProfileInput = z.infer<typeof officeProfileSchema>;
