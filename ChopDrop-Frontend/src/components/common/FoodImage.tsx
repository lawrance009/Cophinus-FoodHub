import type { ReactElement } from "react";
import { useEffect, useState } from "react";

import { getFoodImage, localHeroImage } from "../../lib/images";

export function FoodImage({
  src,
  alt,
  className
}: {
  src: string | null | undefined;
  alt: string;
  className: string;
}): ReactElement {
  const [imageSource, setImageSource] = useState(() => getFoodImage(src));

  useEffect(() => {
    setImageSource(getFoodImage(src));
  }, [src]);

  return (
    <img
      src={imageSource}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setImageSource(localHeroImage)}
    />
  );
}
