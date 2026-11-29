// Shared by the server and the browser (no Node-only imports here)

// The draft stream ends with this marker followed by JSON run metrics; the browser strips it
export const METRICS_MARKER = "\n[[RUN_METRICS]]";
