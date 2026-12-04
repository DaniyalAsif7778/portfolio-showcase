/**
 * Lossless display-size versions for current portfolio images reported by
 * Lighthouse. Original remote files remain in Supabase and are included as
 * the largest srcset candidates.
 */
export const projectImageVariants = {
  "1793815290440-99c2602d-085e-4ff3-8be8-3a29a6a59605.png": {
    fallback: "/project-previews/irontrack-1024-7f0c04fe2d.png",
    originalWidth: 3840,
    originalHeight: 2160,
    variants: [
      { src: "/project-previews/irontrack-768-7f0c04fe2d.png", width: 768 },
      { src: "/project-previews/irontrack-1024-7f0c04fe2d.png", width: 1024 },
      { src: "/project-previews/irontrack-1536-7f0c04fe2d.png", width: 1536 },
      { src: "/project-previews/irontrack-1920-7f0c04fe2d.png", width: 1920 },
    ],
  },
  "1793341622563-e06f396c-a67c-48b2-99f0-0d6611c727c3.png": {
    fallback: "/project-previews/empomanager-768-1ba978d0c6.png",
    originalWidth: 1364,
    originalHeight: 895,
    variants: [
      { src: "/project-previews/empomanager-768-1ba978d0c6.png", width: 768 },
      { src: "/project-previews/empomanager-960-1ba978d0c6.png", width: 960 },
    ],
  },
};
