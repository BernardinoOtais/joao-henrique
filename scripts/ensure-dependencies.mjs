import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"

if (!existsSync("node_modules/turbo/package.json")) {
  console.log("Installing workspace dependencies from package-lock.json...")
  execFileSync(process.execPath, [process.env.npm_execpath, "ci"], {
    stdio: "inherit",
  })
}
