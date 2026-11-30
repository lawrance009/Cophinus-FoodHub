import heroPlatter from "../assets/images/chopdrop-hero-platter.png";

export const localHeroImage = heroPlatter;

export function getFoodImage(imageUrl: string | null | undefined): string {
  return imageUrl && imageUrl.trim().length > 0 ? imageUrl : localHeroImage;
}
