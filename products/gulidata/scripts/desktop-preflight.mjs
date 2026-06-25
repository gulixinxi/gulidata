import { spawnSync } from "node:child_process";
import { withRustPath } from "./desktop-runtime-utils.mjs";

const env = withRustPath();

const commands = [
  ["npm", ["run", "desktop:doctor"]],
  ["npm", ["run", "desktop:cargo-check"]],
  ["npm", ["run", "test:desktop"]],
  ["npm", ["run", "test"]],
  ["npm", ["run", "type-check"]],
  ["npm", ["run", "lint"]],
  ["npm", ["run", "build"]],
];

for (const [command, args] of commands) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env,
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
