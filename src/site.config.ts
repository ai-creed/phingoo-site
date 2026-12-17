export interface MobileConfig {
	ios: string | null;
	android: string | null;
}

export const siteConfig: { url: "https://phingoo.app"; mobile: MobileConfig } =
	{
		url: "https://phingoo.app",
		mobile: {
			ios: null,
			android: null,
		},
	};
