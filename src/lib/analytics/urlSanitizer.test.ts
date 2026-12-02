import { describe, expect, it } from "vitest";
import {
  getRouteIdentity,
  getSanitizedPagePath,
  sanitizePageLocation,
  sanitizeReferrer,
} from "./urlSanitizer";

describe("analytics URL sanitization", () => {
  it("keeps safe state and campaign parameters while removing unknown and sensitive values", () => {
    expect(
      getSanitizedPagePath(
        "/contact",
        "?page=2&utm_source=search&email=ada%40example.com&token=secret",
      ),
    ).toBe("/contact?page=2&utm_source=search");
  });

  it("does not treat campaign-only query changes as a new route", () => {
    expect(
      getRouteIdentity(
        "/projects/demo",
        "?utm_source=search&utm_campaign=spring&email=ada%40example.com",
      ),
    ).toBe("/projects/demo");
  });

  it("strips referrer queries and redacts sensitive path segments", () => {
    expect(
      sanitizePageLocation(
        "https://portfolio.example/projects/ada%40example.com?token=secret",
      ),
    ).toBe("https://portfolio.example/[redacted]");
    expect(
      sanitizeReferrer("https://search.example/?email=ada%40example.com"),
    ).toBe("https://search.example/");
  });
});
