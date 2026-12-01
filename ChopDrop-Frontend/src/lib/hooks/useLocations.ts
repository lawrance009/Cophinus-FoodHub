import { useEffect, useState } from "react";

import { fetchLocations } from "../api/discovery";
import type { LocationOption } from "../../types/discovery";

/** One request per page load, shared by every component that needs the city list. */
let cached: Promise<LocationOption[]> | null = null;

export function useLocations(): LocationOption[] {
  const [locations, setLocations] = useState<LocationOption[]>([]);

  useEffect(() => {
    let active = true;
    cached ??= fetchLocations().catch((error: unknown) => {
      cached = null; // let the next mount retry
      throw error;
    });
    cached.then((value) => active && setLocations(value)).catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return locations;
}
