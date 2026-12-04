import { describe, expect, it } from "vitest";
import { getProjectImageProps } from "./projectImageSources";

const ironTrackOriginal =
  "https://zoqinttgcnecepvzhsvj.supabase.co/storage/v1/object/public/project-images/1793815290440-99c2602d-085e-4ff3-8be8-3a29a6a59605.png";

describe("responsive project image sources", () => {
  it("serves lossless preview sizes and retains the full-resolution original", () => {
    const props = getProjectImageProps(ironTrackOriginal);

    expect(props.src).toBe("/project-previews/irontrack-1024-7f0c04fe2d.png");
    expect(props.srcSet).toContain(
      "/project-previews/irontrack-1920-7f0c04fe2d.png 1920w",
    );
    expect(props.srcSet).toContain(`${ironTrackOriginal} 3840w`);
  });

  it("leaves unknown or non-project images unchanged", () => {
    const externalImage = "https://example.com/image.png";
    expect(getProjectImageProps(externalImage)).toEqual({ src: externalImage });

    const unknownProjectImage =
      "https://project.supabase.co/storage/v1/object/public/project-images/new.png";
    expect(getProjectImageProps(unknownProjectImage)).toEqual({
      src: unknownProjectImage,
    });
  });
});
