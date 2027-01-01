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
