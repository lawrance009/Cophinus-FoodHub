import type { FormEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

import type { LocationOption } from "../../types/discovery";

export type LocationSearchValues = {
  city: string;
  area: string;
  search: string;
};

export function LocationSearchPanel({
  locations,
  initialValues,
  onSubmit,
  compact = false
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

  const selectedLocation = useMemo(
    () => locations.find((location) => location.city === city),
    [city, locations]
  );
  const areaOptions = selectedLocation?.areas ?? [];
  const cityExists = locations.some((location) => location.city === city);
  const areaExists = areaOptions.includes(area);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit({
      city,
      area,
      search: search.trim()
    });
  }

  function handleCityChange(nextCity: string): void {
    setCity(nextCity);
    const nextLocation = locations.find((location) => location.city === nextCity);

    setArea(nextLocation?.areas[0] ?? "");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={
        compact
          ? "grid gap-4 rounded-chopdrop border border-[var(--gray-border)] bg-white p-4 shadow-chopdrop lg:grid-cols-[1fr_1fr_2fr_auto]"
          : "grid gap-4 rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-chopdrop lg:grid-cols-[1.1fr_1fr_1fr_2fr_auto] lg:items-end"
      }
    >
      {!compact ? (
        <div className="self-center">
          <p className="text-base font-extrabold text-[var(--green-primary)]">Where are you ordering from?</p>
        </div>
      ) : null}

      <label className="grid gap-2 text-xs font-bold text-[var(--text-secondary)]">
        Select City
        <select
          value={city}
          onChange={(event) => handleCityChange(event.target.value)}
          className="h-12 w-full rounded-chopdrop border border-[var(--gray-border)] bg-white px-3 text-sm font-bold text-[var(--dark)] outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
        >
          {!city || !cityExists ? (
            <option value={city}>{city ? city : "Select city"}</option>
          ) : null}
          {locations.map((location) => (
            <option key={location.city} value={location.city}>
              {location.city}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-xs font-bold text-[var(--text-secondary)]">
        Select Area
        <select
          value={area}
          onChange={(event) => setArea(event.target.value)}
          className="h-12 w-full rounded-chopdrop border border-[var(--gray-border)] bg-white px-3 text-sm font-bold text-[var(--dark)] outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
        >
          {!area || !areaExists ? (
            <option value={area}>{area ? area : "Select area"}</option>
          ) : null}
          {areaOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-xs font-bold text-[var(--text-secondary)]">
        Search food or restaurant
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-sm font-semibold text-[var(--dark)] outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
          placeholder="Search for food, cuisines or restaurants..."
        />
      </label>

      <button
        type="submit"
        className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white hover:bg-[var(--green-secondary)]"
      >
        <Search aria-hidden="true" size={18} />
        <span className="sr-only">Search</span>
      </button>
    </form>
  );
}
