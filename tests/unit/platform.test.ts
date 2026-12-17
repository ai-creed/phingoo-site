import { describe, expect, it, vi } from "vitest";
import {
	detectOs,
	readWindowsHints,
	windowsArch,
} from "../../src/lib/platform";

const UA = {
	mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
	windows:
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
	iphone:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
	ipad: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
	android:
		"Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
	linux:
		"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
	ipadDesktop:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
};

describe("detectOs", () => {
	it("classifies macOS Chrome as mac", () => {
		expect(detectOs(UA.mac)).toBe("mac");
	});
	it("classifies Windows as windows", () => {
		expect(detectOs(UA.windows)).toBe("windows");
	});
	it("classifies iPhone as mobile", () => {
		expect(detectOs(UA.iphone)).toBe("mobile");
	});
	it("classifies iPad as mobile", () => {
		expect(detectOs(UA.ipad)).toBe("mobile");
	});
	it("classifies Android as mobile", () => {
		expect(detectOs(UA.android)).toBe("mobile");
	});
	it("classifies Linux as other", () => {
		expect(detectOs(UA.linux)).toBe("other");
	});
	it("classifies an empty user agent as other", () => {
		expect(detectOs("")).toBe("other");
	});
	it("classifies an iPad in desktop mode as mac", () => {
		expect(detectOs(UA.ipadDesktop)).toBe("mac");
	});
});

describe("windowsArch", () => {
	it("rule 1: no hints is unknown", () => {
		expect(windowsArch(null)).toBeNull();
	});
	it("rule 2: arm with 32-bit is unknown", () => {
		expect(windowsArch({ architecture: "arm", bitness: "32" })).toBeNull();
	});
	it("rule 2: x86 with 32-bit is unknown", () => {
		expect(windowsArch({ architecture: "x86", bitness: "32" })).toBeNull();
	});
	it("rule 3: arm with 64-bit is windows-arm64", () => {
		expect(windowsArch({ architecture: "arm", bitness: "64" })).toBe(
			"windows-arm64",
		);
	});
	it("rule 3: arm with absent bitness is windows-arm64", () => {
		expect(windowsArch({ architecture: "arm" })).toBe("windows-arm64");
	});
	it("rule 3: arm with empty bitness is windows-arm64", () => {
		expect(windowsArch({ architecture: "arm", bitness: "" })).toBe(
			"windows-arm64",
		);
	});
	it("rule 4: x86 with 64-bit is windows-x64", () => {
		expect(windowsArch({ architecture: "x86", bitness: "64" })).toBe(
			"windows-x64",
		);
	});
	it("rule 5: x86 with absent bitness is unknown", () => {
		expect(windowsArch({ architecture: "x86" })).toBeNull();
	});
	it("rule 5: x86 with empty bitness is unknown", () => {
		expect(windowsArch({ architecture: "x86", bitness: "" })).toBeNull();
	});
	it("rule 5: empty architecture is unknown", () => {
		expect(windowsArch({ architecture: "" })).toBeNull();
	});
});

describe("readWindowsHints", () => {
	it("returns null without userAgentData", async () => {
		await expect(readWindowsHints({})).resolves.toBeNull();
	});
	it("returns null when getHighEntropyValues rejects", async () => {
		const nav = {
			userAgentData: {
				getHighEntropyValues: () => Promise.reject(new Error("denied")),
			},
		};
		await expect(readWindowsHints(nav)).resolves.toBeNull();
	});
	it("returns the resolved hints and asks for architecture and bitness", async () => {
		const hints = { architecture: "arm", bitness: "64" };
		const getHighEntropyValues = vi.fn(() => Promise.resolve(hints));
		const result = await readWindowsHints({
			userAgentData: { getHighEntropyValues },
		});
		expect(result).toBe(hints);
		expect(getHighEntropyValues).toHaveBeenCalledWith([
			"architecture",
			"bitness",
		]);
	});
});
