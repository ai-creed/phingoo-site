import { createTempRoot } from "./temp-root";

export default function setup(): () => void {
	return createTempRoot("pgs-unit");
}
