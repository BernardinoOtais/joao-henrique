"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react"
import { authClient } from "@workspace/auth/client"
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from "@workspace/types"
import { Button } from "@workspace/ui/components/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import { Spinner } from "@workspace/ui/components/spinner"

type Errors = Partial<Record<keyof RegisterInput | "form", string>>

function isRegistration(data: LoginInput): data is RegisterInput {
  return "name" in data && typeof data.name === "string"
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const registering = mode === "register"
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Errors>({})

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    const parsed = registering
      ? registerSchema.safeParse(values)
      : loginSchema.safeParse(values)
    if (!parsed.success) {
      const fields: Errors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof RegisterInput
        fields[key] ??= issue.message
      }
      setErrors(fields)
      form
        .querySelector<HTMLInputElement>(`[name="${Object.keys(fields)[0]}"]`)
        ?.focus()
      return
    }

    setPending(true)
    setErrors({})
    try {
      const { error } = isRegistration(parsed.data)
        ? await authClient.signUp.email(parsed.data)
        : await authClient.signIn.email(parsed.data)
      if (!error) {
        window.location.replace("/dashboard")
        return
      }
      if (error.status === 429) {
        setErrors({ form: "Too many attempts. Please try again later." })
      } else if (error.code === "INVALID_EMAIL_OR_PASSWORD") {
        setErrors({ form: "Incorrect email or password." })
      } else if (error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        setErrors({
          email: "This email is already registered. Try signing in.",
        })
      } else {
        setErrors({ form: "Couldn’t complete your request. Please try again." })
      }
    } catch {
      setErrors({
        form: "Couldn’t connect. Check your connection and try again.",
      })
    }
    setPending(false)
  }

  return (
    <div className="flex w-full flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-semibold tracking-tight">
          {registering ? "Create your account" : "Welcome back"}
        </h1>
        <p className="text-muted-foreground">
          {registering
            ? "Enter your details to get started."
            : "Sign in to your Summit account."}
        </p>
      </header>
      <form noValidate onSubmit={submit} method="post">
        <FieldGroup className="gap-5">
          {registering && (
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="name">Full name</FieldLabel>
              <InputGroup className="h-11">
                <InputGroupInput
                  id="name"
                  name="name"
                  autoComplete="name"
                  placeholder="Your full name"
                  required
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "name-error" : undefined}
                />
                <InputGroupAddon>
                  <UserRound />
                </InputGroupAddon>
              </InputGroup>
              <FieldError id="name-error">{errors.name}</FieldError>
            </Field>
          )}
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email address</FieldLabel>
            <InputGroup className="h-11">
              <InputGroupInput
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
              <InputGroupAddon>
                <Mail />
              </InputGroupAddon>
            </InputGroup>
            <FieldError id="email-error">{errors.email}</FieldError>
          </Field>
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <InputGroup className="h-11">
              <InputGroupInput
                id="password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete={registering ? "new-password" : "current-password"}
                placeholder={
                  registering ? "At least 8 characters" : "Enter your password"
                }
                required
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
              />
              <InputGroupAddon>
                <LockKeyhole />
              </InputGroupAddon>
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-sm"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <FieldError id="password-error">{errors.password}</FieldError>
          </Field>
          {errors.form && <FieldError>{errors.form}</FieldError>}
          <Button type="submit" disabled={pending} className="mt-1 h-11">
            {registering ? "Create account" : "Sign in"}
            {pending ? (
              <Spinner data-icon="inline-end" />
            ) : (
              <ArrowRight data-icon="inline-end" />
            )}
          </Button>
        </FieldGroup>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {registering ? "Already have an account?" : "Don’t have an account?"}{" "}
        <Link
          className="font-medium text-primary hover:underline"
          href={registering ? "/login" : "/register"}
        >
          {registering ? "Sign in" : "Create account"}
        </Link>
      </p>
    </div>
  )
}
