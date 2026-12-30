import { defineConfig } from "orval";

export default defineConfig({
  backend: {
    input: {
      target: "http://127.0.0.1:8000/openapi.json",
    },

    output: {
      mode: "tags-split",
      target: "./src/api/generated/endpoints",
      schemas: "./src/api/generated/models",
      client: "react-query",
      httpClient: "fetch",
      clean: true,
      override: {
        mutator: {
          path: "./src/api/client.ts",
          name: "apiClient",
        },
      },
    },
  },
});
