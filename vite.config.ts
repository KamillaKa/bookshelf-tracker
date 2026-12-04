import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/bookshelf-tracker/",
  test: {
    environment: "node",
  },
});
