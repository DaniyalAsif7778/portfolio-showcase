import { projectImageVariants } from "./projectImageVariantData.js";

type ImageVariant = { src: string; width: number };

type ProjectImageVariantSet = {
  fallback: string;
  originalWidth: number;
  originalHeight: number;
  variants: ImageVariant[];
};

const PROJECT_IMAGE_VARIANTS = projectImageVariants as Record<
  string,
  ProjectImageVariantSet
>;

export type ProjectImageProps = {
  src: string;
  srcSet?: string;
  sizes?: string;
  width?: number;
  height?: number;
};

/**
 * Use lossless, high-resolution local variants for the two oversized previews
 * measured in Lighthouse. Keep each original as the largest srcSet candidate.
 */
export const getProjectImageProps = (
  imageUrl: string,
  sizes = "(max-width: 767px) 90vw, (max-width: 1100px) 52vw, 48vw",
): ProjectImageProps => {
  try {
    const url = new URL(imageUrl, "https://portfolio.local");
    if (!/(^|\.)supabase\.co$/i.test(url.hostname)) return { src: imageUrl };
    if (!url.pathname.includes("/storage/v1/object/public/project-images/")) {
      return { src: imageUrl };
    }

    const filename = decodeURIComponent(url.pathname.split("/").at(-1) || "");
    const variantSet = PROJECT_IMAGE_VARIANTS[filename];
    if (!variantSet) return { src: imageUrl };

    const srcSet = [
      ...variantSet.variants.map(({ src, width }) => `${src} ${width}w`),
      `${url.href} ${variantSet.originalWidth}w`,
    ].join(", ");

    return {
      src: variantSet.fallback,
      srcSet,
      sizes,
      width: variantSet.originalWidth,
      height: variantSet.originalHeight,
    };
  } catch {
    return { src: imageUrl };
  }
};
