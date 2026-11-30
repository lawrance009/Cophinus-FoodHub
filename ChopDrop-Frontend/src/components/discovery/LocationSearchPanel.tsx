import type { FormEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";

import type { LocationOption } from "../../types/discovery";

export type LocationSearchValues = {
  city: string;
  area: string;
  search: string;
};

const fieldLabel = "text-xs font-semibold text-ink-400";
const fieldControl =
  "w-full min-w-0 appearance-none bg-transparent text-[0.95rem] font-semibold text-ink-900 outline-none placeholder:font-normal placeholder:text-ink-400";

/**
 * One bar, three answers: which city, which area, what food. Location comes
 * first because V1 discovery is deliberately area-based, not GPS-based.
 */
export function LocationSearchPanel({
  locations,
  initialValues,
  onSubmit,
  compact = false,
}: {
  locations: LocationOption[];
  initialValues: LocationSearchValues;
  onSubmit: (values: LocationSearchValues) => void;
  compact?: boolean;
}): ReactElement {
  const [city, setCity] = useState(initialValues.city);
  const [area, setArea] = useState(initialValues.area);
  const [search, setSearch] = useState(initialValues.search);

  useEffect(() => {
    setCity(initialValues.city);
    setArea(initialValues.area);
    setSearch(initialValues.search);
  }, [initialValues.area, initialValues.city, initialValues.search]);

  const areaOptions = useMemo(
    () => locations.find((location) => location.city === city)?.areas ?? [],
    [city, locations],
  );
  const cityExists = locations.some((location) => location.city === city);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit({ city, area, search: search.trim() });
  }

  function handleCityChange(nextCity: string): void {
    setCity(nextCity);
    setArea(locations.find((location) => location.city === nextCity)?.areas[0] ?? "");
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={`grid gap-1 rounded-[22px] bg-white p-2 shadow-lift ring-1 ring-line sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)_minmax(0,1.3fr)_auto] sm:items-stretch ${
        compact ? "" : "lg:max-w-[680px]"
      }`}
    >
      <label className="flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors focus-within:bg-leaf-50 hover:bg-leaf-50">
        <MapPin size={18} className="shrink-0 text-basket-500" aria-hidden="true" />
        <span className="grid min-w-0 flex-1">
          <span className={fieldLabel}>City</span>
          <select value={city} onChange={(event) => handleCityChange(event.target.value)} className={fieldControl}>
            {!cityExists ? <option value={city}>{city || "Choose city"}</option> : null}
            {locations.map((location) => (
              <option key={location.city} value={location.city}>
                {location.city}
              </option>
            ))}
          </select>
        </span>
      </label>

      <label className="grid rounded-2xl px-4 py-2.5 transition-colors focus-within:bg-leaf-50 hover:bg-leaf-50 sm:border-l sm:border-line">
        <span className={fieldLabel}>Area</span>
        <select value={area} onChange={(event) => setArea(event.target.value)} className={fieldControl}>
          {!areaOptions.includes(area) ? <option value={area}>{area || "Choose area"}</option> : null}
          {areaOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>

      <label className="grid rounded-2xl px-4 py-2.5 transition-colors focus-within:bg-leaf-50 hover:bg-leaf-50 sm:border-l sm:border-line">
        <span className={fieldLabel}>Craving</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={fieldControl}
          placeholder="Ndolé, soya, poulet DG…"
          maxLength={80}
        />
      </label>

      <button
        type="submit"
        className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-forest-800 px-6 font-bold text-leaf-50 transition hover:bg-forest-900 active:scale-[0.97] sm:h-auto"
      >
        <Search size={18} aria-hidden="true" />
        <span>Find food</span>
      </button>
    </form>
  );
}
