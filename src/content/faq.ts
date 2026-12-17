export type FaqGroup = "start" | "install" | "mobile" | "data";

export interface FaqItem {
	id: string;
	question: string;
	answerHtml: string;
	group: FaqGroup;
	/** 1-based position in the home page FAQ. */
	home?: number;
}

export const FAQ_GROUPS: readonly { id: FaqGroup; title: string }[] = [
	{ id: "start", title: "Getting started" },
	{ id: "install", title: "Install and updates" },
	{ id: "mobile", title: "Phingoo Mobile" },
	{ id: "data", title: "Your data" },
];

export const FAQ: readonly FaqItem[] = [
	{
		id: "free",
		group: "start",
		home: 1,
		question: "Is Phingoo free?",
		answerHtml:
			"<p>Yes. The source is on GitHub under FSL-1.1-ALv2. Each release becomes Apache 2.0 two years after it ships.</p>",
	},
	{
		id: "requirements",
		group: "start",
		home: 2,
		question: "What do I need?",
		answerHtml:
			"<p>Git and at least one agent CLI: Claude Code, Codex, Cursor or Antigravity. Phingoo runs the agents you already use, signed in with your own accounts.</p>",
	},
	{
		id: "for-me",
		group: "start",
		question: "Is Phingoo for me?",
		answerHtml:
			"<p><strong>Yes, if</strong> you already run coding agents and want several at once, each in its own worktree, and you like working in the terminal.</p>" +
			"<p><strong>Probably not, if</strong> you prompt one agent now and then. Its own CLI is enough.</p>",
	},
	{
		id: "editor",
		group: "start",
		home: 5,
		question: "Does it replace my editor?",
		answerHtml:
			"<p>No. Phingoo runs agents and lets you review their diffs. Keep your editor for writing code.</p>",
	},
	{
		id: "resume",
		group: "start",
		question: "Can agents pick up where they left off after a restart?",
		answerHtml:
			"<p>Yes. Agents that register a resume command reopen their conversation when Phingoo restarts. The bundled skills set this up for you.</p>",
	},
	{
		id: "platforms",
		group: "install",
		home: 4,
		question: "Which platforms are supported?",
		answerHtml:
			"<p>macOS on Apple Silicon and Intel (one universal build), and Windows on x64 and arm64. There's no Linux build yet.</p>",
	},
	{
		id: "windows",
		group: "install",
		question: "Windows says “Windows protected your PC”",
		answerHtml:
			"<p>The Windows installer isn't code-signed yet, so SmartScreen warns the first time you run it. Choose <strong>More info</strong>, then <strong>Run anyway</strong>. It won't ask again for that version.</p>",
	},
	{
		id: "windows-arm64",
		group: "install",
		question: "How do I install the Windows arm64 build?",
		answerHtml:
			'<p>Download the zip, unzip it anywhere and run Phingoo from that folder. This build doesn\'t update itself, so download new versions from <a class="lnk" href="https://github.com/ai-creed/phingoo/releases">Releases</a>.</p>',
	},
	{
		id: "updates",
		group: "install",
		question: "How do updates work?",
		answerHtml:
			"<p>On macOS and Windows x64, Phingoo downloads updates in the background from GitHub Releases and installs them when you quit.</p>",
	},
	{
		id: "pairing",
		group: "mobile",
		question: "How do I pair my phone?",
		answerHtml:
			"<p>In Phingoo on your computer, open <strong>Phone Bridge</strong> and show the QR code. Scan it with Phingoo Mobile, then check that both screens show the same 6-digit code.</p>",
	},
	{
		id: "remote",
		group: "mobile",
		question: "Can I reach my computer away from home?",
		answerHtml:
			"<p>Yes. Phingoo Mobile can connect through our relay, through Tailscale, or through a relay you run yourself. The relay passes encrypted messages along and can't read them.</p>",
	},
	{
		id: "phone-typing",
		group: "mobile",
		question: "Can I stop the phone from typing into terminals?",
		answerHtml:
			"<p>Yes. In Phone Bridge, turn off <strong>Type into terminals</strong>. The phone can still watch sessions and answer questions. To cut it off completely, unpair it.</p>",
	},
	{
		id: "data-location",
		group: "data",
		question: "Where does Phingoo keep its data?",
		answerHtml:
			"<p>On your computer only:</p>" +
			"<ul><li>macOS: <code>~/Library/Application Support/Phingoo</code> and <code>~/Library/Logs/Phingoo</code></li><li>Windows: <code>%APPDATA%\\Phingoo</code></li></ul>",
	},
	{
		id: "delete",
		group: "data",
		question: "How do I delete everything?",
		answerHtml:
			"<p>Quit Phingoo, delete the folders above, then uninstall the app. Uninstalling alone keeps the folders.</p>",
	},
	{
		id: "code-leaves",
		group: "data",
		home: 3,
		question: "Does my code leave my computer?",
		answerHtml:
			'<p>Update checks to GitHub, and a phone notification if you\'ve paired Phingoo Mobile. No analytics, no crash reports. <a class="lnk" href="/privacy">Read the privacy page</a>.</p>',
	},
];

export function homeFaq(): FaqItem[] {
	return FAQ.filter((q) => q.home !== undefined).sort(
		(a, b) => (a.home ?? 0) - (b.home ?? 0),
	);
}
