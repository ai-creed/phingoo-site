import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://phingoo.app",
	output: "static",
	trailingSlash: "never",
	// support.html rather than support/index.html: the Worker's drop-trailing-slash serves it at /support.
	build: { format: "file" },
});
