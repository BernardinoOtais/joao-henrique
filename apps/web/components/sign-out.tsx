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
