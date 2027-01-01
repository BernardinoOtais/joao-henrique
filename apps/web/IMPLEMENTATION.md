# Sign-in, registration, and dashboard

The Next.js app uses the [shared Better Auth package](../../packages/auth/IMPLEMENTATION.md)
and [Zod schemas](../../packages/types/IMPLEMENTATION.md). Both forms display
field errors before sending a request. Better Auth handles credentials and
session cookies. After authentication or sign-out, a full navigation starts
a fresh TanStack Query cache.

## Run locally

Follow the [auth setup](../../packages/auth/IMPLEMENTATION.md#local-setup)
to configure PostgreSQL, apply migrations, and set the app URL and secret.
The shadcn components are committed under `packages/ui/src/components`.
To recreate them in the original starter, run this from the repository root.

```sh
npx shadcn@latest add field input-group card spinner -c apps/web
```

The desktop forms and dashboard use [the alpine illustration](public/alpine.webp).
The shared theme in `packages/ui/src/styles/globals.css` uses these primary colors.

```css
:root {
  --primary: oklch(0.49 0.19 262);
}

.dark {
  --primary: oklch(0.8 0.1 262);
}
```

Start the web app with `npm run dev` from the repository root.
The development server uses [localhost:3000](http://localhost:3000).
The [startup hooks](../../README.md#automatic-database-startup) start the
configured local database before the web server.

## Verify the flow

1. Open `/dashboard` as a guest. The server redirects to `/login`.
2. Submit an empty form to see validation errors. Follow **Create account** to `/register`.
3. Register with a name, an email, and a password of 8 to 128 characters.
4. Check the name, email, and membership date on the dashboard.
5. Open `/login` with the active session. The server redirects to `/dashboard`.
6. Sign out and sign in again with the same credentials.

The root route directs visitors to the dashboard. The dashboard checks
the session on every server render before reading the user profile.
The cookie check skips anonymous lookups. Better Auth verifies the session
before access is granted.

## Implementation files

### `packages/types/src/index.ts`

```ts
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
```

### `packages/auth/src/index.ts`

```ts
import { prismaAdapter } from "@better-auth/prisma-adapter"
import { getDb } from "@workspace/database"
import { authConfigSchema } from "@workspace/types"
import { betterAuth } from "better-auth"
import { getSessionCookie } from "better-auth/cookies"
import { nextCookies, toNextJsHandler } from "better-auth/next-js"

function createAuth() {
  const config = authConfigSchema.parse({
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  })

  return betterAuth({
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database: prismaAdapter(getDb(), { provider: "postgresql" }),
    emailAndPassword: { enabled: true },
    session: {
      expiresIn: 7 * 24 * 60 * 60,
      disableSessionRefresh: true,
    },
    plugins: [nextCookies()],
  })
}

let auth: ReturnType<typeof createAuth> | undefined

export function getAuth() {
  return (auth ??= createAuth())
}

export type Session = ReturnType<typeof getAuth>["$Infer"]["Session"]
export type User = Session["user"]

export async function getSession(headers: Headers) {
  if (!getSessionCookie(headers)) return null
  return getAuth().api.getSession({ headers })
}

export const authHandlers = toNextJsHandler((request: Request) =>
  getAuth().handler(request)
)
```

### `packages/auth/src/client.ts`

```ts
"use client"

import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient()
```

### `apps/web/app/page.tsx`

```tsx
import { redirect } from "next/navigation"

export default function Home() {
  redirect("/dashboard")
}
```

### `apps/web/app/(auth)/layout.tsx`

```tsx
import Image from "next/image"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { getSession } from "@workspace/auth"
import { Wordmark } from "@/components/wordmark"

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (await getSession(await headers())) redirect("/dashboard")

  return (
    <main className="grid min-h-svh lg:grid-cols-2 lg:p-4">
      <div className="flex flex-col px-6 py-7 sm:px-12 lg:py-6">
        <Wordmark />
        <div className="mx-auto flex w-full max-w-[390px] flex-1 items-center py-12 lg:pb-20">
          {children}
        </div>
      </div>
      <div className="relative hidden overflow-hidden rounded-3xl lg:block">
        <Image
          src="/alpine.webp"
          loading="eager"
          alt=""
          fill
          sizes="50vw"
          className="object-cover"
        />
      </div>
    </main>
  )
}
```

### `apps/web/app/(auth)/login/page.tsx`

```tsx
import { AuthForm } from "@/components/auth-form"

export const metadata = { title: "Sign in | Summit" }

export default function LoginPage() {
  return <AuthForm mode="login" />
}
```

### `apps/web/app/(auth)/register/page.tsx`

```tsx
import { AuthForm } from "@/components/auth-form"

export const metadata = { title: "Create account | Summit" }

export default function RegisterPage() {
  return <AuthForm mode="register" />
}
```

### `apps/web/components/wordmark.tsx`

```tsx
import { MountainSnow } from "lucide-react"

export function Wordmark() {
  return (
    <div className="flex items-center gap-2 text-xl font-semibold tracking-tight">
      <MountainSnow className="size-8 text-primary" strokeWidth={2.5} />
      Summit
    </div>
  )
}
```

### `apps/web/components/auth-form.tsx`

```tsx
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
```

### `apps/web/app/dashboard/page.tsx`

```tsx
import Image from "next/image"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { getSession } from "@workspace/auth"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { SignOut } from "@/components/sign-out"
import { Wordmark } from "@/components/wordmark"

export const metadata = { title: "Dashboard | Summit" }

export default async function Dashboard() {
  const session = await getSession(await headers())
  if (!session) redirect("/login")

  const { user } = session
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: "UTC",
  })
  return (
    <div className="mx-auto max-w-5xl px-6">
      <header className="flex items-center justify-between gap-4 py-6">
        <Wordmark />
        <SignOut />
      </header>
      <main className="flex flex-col gap-6 pb-12">
        <div className="relative h-48 overflow-hidden rounded-2xl sm:h-64">
          <Image
            src="/alpine.webp"
            loading="eager"
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="object-cover object-[center_45%]"
          />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <Card>
          <CardHeader>
            <CardTitle>Your account</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-6 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Name</dt>
                <dd className="mt-1 wrap-anywhere">{user.name}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email address</dt>
                <dd className="mt-1 wrap-anywhere">{user.email}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Member since</dt>
                <dd className="mt-1">{date.format(user.createdAt)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
```

### `apps/web/components/sign-out.tsx`

```tsx
"use client"

import { useState } from "react"
import { LogOut } from "lucide-react"
import { authClient } from "@workspace/auth/client"
import { Button } from "@workspace/ui/components/button"
import { FieldError } from "@workspace/ui/components/field"
import { Spinner } from "@workspace/ui/components/spinner"

export function SignOut() {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle")

  async function signOut() {
    setStatus("pending")
    try {
      const { error } = await authClient.signOut()
      if (error) return setStatus("error")
      window.location.replace("/login")
    } catch {
      setStatus("error")
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant="outline"
        onClick={signOut}
        disabled={status === "pending"}
      >
        {status === "pending" ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <LogOut data-icon="inline-start" />
        )}
        Sign out
      </Button>
      {status === "error" && (
        <FieldError>Sign-out failed. Try again.</FieldError>
      )}
    </div>
  )
}
```

### `apps/web/trpc/router.ts`

```ts
import { initTRPC } from "@trpc/server"
import { getSession } from "@workspace/auth"

const t = initTRPC.context<{ headers: Headers }>().create()

export const appRouter = t.router({
  health: t.procedure.query(() => ({ ok: true })),
  viewer: t.procedure.query(async ({ ctx }) => {
    const session = await getSession(ctx.headers)
    if (!session) return null

    const { id, name, image } = session.user
    return { id, name, image }
  }),
})

export type AppRouter = typeof appRouter
```
