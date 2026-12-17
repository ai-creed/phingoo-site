const UPDATED_FORMAT = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

export function formatUpdated(iso: string): string {
	return UPDATED_FORMAT.format(new Date(`${iso}T00:00:00Z`));
}
