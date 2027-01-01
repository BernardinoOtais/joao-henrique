import { z } from "zod"

export const databaseConfigSchema = z.object({
  DATABASE_URL: z.string().trim().min(1),
})

export type DatabaseConfig = z.infer<typeof databaseConfigSchema>

export const authConfigSchema = z.object({
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  BETTER_AUTH_SECRET: z.string().trim().min(32),
})

export type AuthConfig = z.infer<typeof authConfigSchema>

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password."),
})

export const registerSchema = loginSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Use up to 100 characters."),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(128, "Use up to 128 characters."),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
