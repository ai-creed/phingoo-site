/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

export default getViteConfig({
	test: {
		include: ["tests/unit/**/*.test.ts"],
		globalSetup: ["tests/support/unit-setup.ts"],
		env: {
			PHINGOO_RELEASE_FIXTURE: "tests/fixtures/release-v2.1.0.json",
		},
	},
});
