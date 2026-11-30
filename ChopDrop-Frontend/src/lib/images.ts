import heroPlatter from "../assets/images/hero-platter.webp";

export const localHeroImage = heroPlatter;

export function getFoodImage(imageUrl: string | null | undefined): string {
  if (!imageUrl || imageUrl.trim().length === 0) {
    return localHeroImage;
  }
  // Seeded Unsplash photos are served full size by default (often 3–6 MB).
  // Ask the CDN for a width-capped WebP instead — vital on Cameroonian mobile data.
  if (imageUrl.startsWith("https://images.unsplash.com/") && !imageUrl.includes("?")) {
    return `${imageUrl}?auto=format&fit=crop&w=800&q=70`;
  }
  return imageUrl;
}
