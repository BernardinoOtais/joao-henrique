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
