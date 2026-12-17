import astro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";

export default [
	{
		ignores: [
			"dist/",
			".astro/",
			".wrangler/",
			"test-results/",
			"playwright-report/",
			"docs/design/mockups/",
			".ai-whisper/",
		],
	},
	...tseslint.configs.recommended,
	...astro.configs.recommended,
];
