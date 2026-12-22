import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    // Typing into dialogs is slow in jsdom on a busy machine, such as a CI runner.
    testTimeout: 15_000,
    setupFiles: ["./src/test/setup.ts"],
  },
});
