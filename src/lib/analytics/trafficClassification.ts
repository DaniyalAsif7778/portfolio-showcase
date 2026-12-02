import { TRAFFIC_MODE_KEY } from "./analytics.config";
import type { TrafficType } from "./analytics.types";

export function getTrafficType(): TrafficType {
  if (typeof window === "undefined") return "external";

  try {
    return window.localStorage.getItem(TRAFFIC_MODE_KEY) === "internal"
      ? "internal"
      : "external";
  } catch {
    return "external";
  }
}
