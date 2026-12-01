import type { ChangeEvent, FormEvent, ReactElement } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Camera, Check, ImageOff, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { FoodImage } from "../../components/common/FoodImage";
import { springPop } from "../../components/motion/primitives";
import { Button } from "../../components/ui/Button";
import { Sheet } from "../../components/ui/primitives";
import { KitchenShell, useKitchen } from "../../components/vendor/KitchenShell";
import { getApiErrorMessage } from "../../lib/api/errors";
import {
  createDish,
  createMenuSection,
  DISH_PRICE_LIMITS,
  dishPhotoMaxBytes,
  dishPhotoTypes,
  getKitchenMenu,
  removeDish,
  removeDishPhoto,
  removeMenuSection,
  renameMenuSection,
  reorderMenuSections,
  setDishAvailable,
  updateDish,
  uploadDishPhoto,
  type KitchenMenu,
  type KitchenMenuItem,
} from "../../lib/api/staff";
import { formatXaf } from "../../lib/format";

const inputClass =
  "h-12 w-full rounded-control border-2 border-line bg-white px-4 text-base text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-forest-800";

const SECTION_SUGGESTIONS = ["Main dishes", "Grills", "Sides", "Drinks"];

export function VendorMenuPage(): ReactElement {
  return (
    <KitchenShell>
      <MenuEditor />
    </KitchenShell>
  );
}

type DishDraft = { mode: "new"; sectionId?: string } | { mode: "edit"; dish: KitchenMenuItem };

function MenuEditor(): ReactElement {
  const { accessToken } = useKitchen();
  const [menu, setMenu] = useState<KitchenMenu | null>(null);
  const [draft, setDraft] = useState<DishDraft | null>(null);
  const [addingSection, setAddingSection] = useState(false);

  const reload = useCallback(async () => {
    if (!accessToken) return;
    try {
      setMenu(await getKitchenMenu(accessToken));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }, [accessToken]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const dishesBySection = useMemo(() => {
    const map = new Map<string, KitchenMenuItem[]>();
    for (const item of menu?.items ?? []) {
      map.set(item.sectionId, [...(map.get(item.sectionId) ?? []), item]);
    }
    return map;
  }, [menu]);

  async function toggle(item: KitchenMenuItem): Promise<void> {
    const next = !item.isAvailable;
    const flip = (value: boolean) =>
      setMenu((current) =>
        current ? { ...current, items: current.items.map((dish) => (dish.id === item.id ? { ...dish, isAvailable: value } : dish)) } : current,
      );
    // Optimistic: flip now, undo if the server says no.
    flip(next);
    try {
      await setDishAvailable(accessToken, item.id, next);
    } catch (error) {
      flip(!next);
      toast.error(getApiErrorMessage(error));
    }
  }

  async function move(index: number, direction: -1 | 1): Promise<void> {
    if (!menu) return;
    const order = menu.sections.map((section) => section.id);
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    const previous = menu;
    const byId = new Map(menu.sections.map((section) => [section.id, section]));
    setMenu({ ...menu, sections: order.map((id) => byId.get(id)!) });
    try {
      await reorderMenuSections(accessToken, order);
    } catch (error) {
      setMenu(previous);
      toast.error(getApiErrorMessage(error));
    }
  }

  const closeDraft = useCallback(() => setDraft(null), []);
  const soldOut = menu?.items.filter((item) => !item.isAvailable).length ?? 0;
  const hasSections = (menu?.sections.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display-md font-extrabold text-ink-900">Your menu</h1>
          <p className="mt-2 max-w-xl text-ink-600">
            Add your dishes and prices, group them into sections, and switch a dish off when it runs out.
            {soldOut > 0 ? ` ${soldOut} ${soldOut === 1 ? "dish is" : "dishes are"} off right now.` : ""}
          </p>
        </div>
        {hasSections ? (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setAddingSection(true)}>
              <Plus size={16} aria-hidden="true" /> New section
            </Button>
            <Button size="sm" onClick={() => setDraft({ mode: "new" })}>
              <Plus size={16} aria-hidden="true" /> Add dish
            </Button>
          </div>
        ) : null}
      </div>

      {menu === null ? (
        <div className="mt-10 flex justify-center text-ink-400">
          <Loader2 className="animate-spin" aria-label="Loading menu" />
        </div>
      ) : !hasSections ? (
        <FirstSection
          onCreate={async (name) => {
            await createMenuSection(accessToken, name);
            await reload();
            toast.success(`"${name}" is ready. Now add your first dish.`);
          }}
        />
      ) : (
        <>
          <AnimatePresence>
            {addingSection ? (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-6">
                <SectionNameForm
                  submitLabel="Add section"
                  onCancel={() => setAddingSection(false)}
                  onSubmit={async (name) => {
                    await createMenuSection(accessToken, name);
                    setAddingSection(false);
                    await reload();
                  }}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>

          {menu.sections.map((section, index) => (
            <SectionBlock
              key={section.id}
              name={section.name}
              dishes={dishesBySection.get(section.id) ?? []}
              isFirst={index === 0}
              isLast={index === menu.sections.length - 1}
              onMove={(direction) => void move(index, direction)}
              onRename={async (name) => {
                await renameMenuSection(accessToken, section.id, name);
                await reload();
              }}
              onRemove={async () => {
                await removeMenuSection(accessToken, section.id);
                await reload();
                toast.success(`"${section.name}" removed.`);
              }}
              onAddDish={() => setDraft({ mode: "new", sectionId: section.id })}
              onEditDish={(dish) => setDraft({ mode: "edit", dish })}
              onToggleDish={(dish) => void toggle(dish)}
            />
          ))}
        </>
      )}

      {menu ? <DishSheet draft={draft} menu={menu} onClose={closeDraft} onSaved={reload} /> : null}
    </div>
  );
}

/* --------------------------------- sections -------------------------------- */

function FirstSection({ onCreate }: { onCreate: (name: string) => Promise<void> }): ReactElement {
  return (
    <div className="mt-10 rounded-card bg-white p-6 shadow-lift sm:p-8">
      <h2 className="text-xl font-bold text-ink-900">Start your menu</h2>
      <p className="mt-2 text-ink-600">
        Dishes live in sections, like "Main dishes" or "Drinks". Name your first section, then add dishes to it.
      </p>
      <div className="mt-5">
        <SectionNameForm submitLabel="Create section" onSubmit={onCreate} suggestions={SECTION_SUGGESTIONS} />
      </div>
    </div>
  );
}

function SectionNameForm({
  initial = "",
  submitLabel,
  onSubmit,
  onCancel,
  suggestions,
}: {
  initial?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel?: () => void;
  suggestions?: string[];
}): ReactElement {
  const [name, setName] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Give the section a name.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit(trimmed);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`section-name-${submitLabel}`}>
          Section name
        </label>
        <input
          id={`section-name-${submitLabel}`}
          className={`${inputClass} min-w-0 flex-1 basis-56`}
          value={name}
          maxLength={120}
          placeholder="Section name, e.g. Main dishes"
          onChange={(event) => setName(event.target.value)}
          autoFocus
        />
        <Button type="submit" disabled={saving} className="h-12">
          {saving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" className="h-12" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
      {suggestions ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setName(suggestion)}
              className="rounded-full bg-leaf-100 px-3 py-1 text-sm font-semibold text-forest-800 transition hover:bg-leaf-300"
            >
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}
    </form>
  );
}

function SectionBlock({
  name,
  dishes,
  isFirst,
  isLast,
  onMove,
  onRename,
  onRemove,
  onAddDish,
  onEditDish,
  onToggleDish,
}: {
  name: string;
  dishes: KitchenMenuItem[];
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: -1 | 1) => void;
  onRename: (name: string) => Promise<void>;
  onRemove: () => Promise<void>;
  onAddDish: () => void;
  onEditDish: (dish: KitchenMenuItem) => void;
  onToggleDish: (dish: KitchenMenuItem) => void;
}): ReactElement {
  const [renaming, setRenaming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const iconButton =
    "flex h-9 w-9 items-center justify-center rounded-full text-ink-600 transition hover:bg-leaf-100 hover:text-ink-900 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <motion.section layout transition={springPop} className="mt-10" aria-label={name}>
      {renaming ? (
        <SectionNameForm
          initial={name}
          submitLabel="Save name"
          onCancel={() => setRenaming(false)}
          onSubmit={async (next) => {
            await onRename(next);
            setRenaming(false);
          }}
        />
      ) : (
        <div className="flex items-center gap-1">
          <h2 className="mr-auto text-xl font-bold text-ink-900">
            {name} <span className="text-base font-medium text-ink-400">· {dishes.length}</span>
          </h2>
          <button type="button" className={iconButton} disabled={isFirst} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>
            <ArrowUp size={18} aria-hidden="true" />
          </button>
          <button type="button" className={iconButton} disabled={isLast} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>
            <ArrowDown size={18} aria-hidden="true" />
          </button>
          <button type="button" className={iconButton} onClick={() => setRenaming(true)} aria-label={`Rename ${name}`}>
            <Pencil size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={iconButton}
            disabled={dishes.length > 0}
            title={dishes.length > 0 ? "Move or remove its dishes first" : undefined}
            onClick={() => {
              setRemoving(true);
              onRemove()
                .catch((error: unknown) => toast.error(getApiErrorMessage(error)))
                .finally(() => setRemoving(false));
            }}
            aria-label={`Remove ${name}`}
          >
            {removing ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Trash2 size={17} aria-hidden="true" />}
          </button>
        </div>
      )}

      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card bg-white shadow-lift">
        {dishes.map((dish) => (
          <li key={dish.id} className="flex items-center gap-4 px-4 py-3">
            <FoodImage
              src={dish.imageUrl}
              alt=""
              className={`h-14 w-14 shrink-0 rounded-control object-cover transition ${dish.isAvailable ? "" : "grayscale"}`}
            />
            <button type="button" onClick={() => onEditDish(dish)} className="min-w-0 flex-1 text-left" aria-label={`Edit ${dish.name}`}>
              <p className={`truncate font-semibold ${dish.isAvailable ? "text-ink-900" : "text-ink-400 line-through"}`}>{dish.name}</p>
              <p className="truncate text-sm text-ink-600">
                {formatXaf(dish.priceXaf)}
                {dish.description ? ` · ${dish.description}` : ""}
              </p>
            </button>
            <button type="button" className={iconButton} onClick={() => onEditDish(dish)} aria-label={`Edit ${dish.name}`}>
              <Pencil size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={dish.isAvailable}
              aria-label={`${dish.name} available`}
              onClick={() => onToggleDish(dish)}
              className={`relative flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${
                dish.isAvailable ? "bg-leaf-500" : "bg-ink-400/40"
              }`}
            >
              <motion.span className="h-6 w-6 rounded-full bg-white shadow" animate={{ x: dish.isAvailable ? 24 : 0 }} transition={springPop} />
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onAddDish}
            className="flex w-full items-center gap-2 px-4 py-3 text-left font-semibold text-forest-800 transition hover:bg-leaf-50"
          >
            <Plus size={18} aria-hidden="true" /> Add a dish to {name}
          </button>
        </li>
      </ul>
    </motion.section>
  );
}

/* ---------------------------------- dishes --------------------------------- */

function DishSheet({
  draft,
  menu,
  onClose,
  onSaved,
}: {
  draft: DishDraft | null;
  menu: KitchenMenu;
  onClose: () => void;
  onSaved: () => Promise<void>;
}): ReactElement {
  const { accessToken } = useKitchen();
  const editing = draft?.mode === "edit" ? draft.dish : null;
  const [form, setForm] = useState({ name: "", description: "", price: "", sectionId: "" });
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // Photo changes are held here and sent with "Save", like every other field.
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [dropPhoto, setDropPhoto] = useState(false);

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.preview);
  }, [photo]);

  // Fill the form each time the drawer opens for a dish (or for a new one).
  useEffect(() => {
    if (!draft) return;
    setConfirmRemove(false);
    setPhoto(null);
    setDropPhoto(false);
    if (draft.mode === "edit") {
      setForm({
        name: draft.dish.name,
        description: draft.dish.description ?? "",
        price: String(draft.dish.priceXaf),
        sectionId: draft.dish.sectionId,
      });
    } else {
      setForm({ name: "", description: "", price: "", sectionId: draft.sectionId ?? menu.sections[0]?.id ?? "" });
    }
  }, [draft, menu.sections]);

  const set = (field: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [field]: value }));

  function validate(): { name: string; description: string; priceXaf: number; sectionId: string } | null {
    const name = form.name.trim();
    const priceXaf = Number(form.price);
    if (name.length < 2) {
      toast.error("Give the dish a name.");
      return null;
    }
    if (!Number.isInteger(priceXaf) || priceXaf < DISH_PRICE_LIMITS.min || priceXaf > DISH_PRICE_LIMITS.max) {
      toast.error(`Enter a price in whole francs, between ${formatXaf(DISH_PRICE_LIMITS.min)} and ${formatXaf(DISH_PRICE_LIMITS.max)}.`);
      return null;
    }
    if (!form.sectionId) {
      toast.error("Pick a section for the dish.");
      return null;
    }
    return { name, description: form.description.trim(), priceXaf, sectionId: form.sectionId };
  }

  async function save(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    const input = validate();
    if (!input) return;
    setSaving(true);
    let dishId = editing?.id ?? null;
    try {
      if (editing) {
        await updateDish(accessToken, editing.id, input);
      } else {
        dishId = await createDish(accessToken, input);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
      setSaving(false);
      return;
    }

    // The dish is saved. A photo problem must not lose that, so it is reported on its own.
    try {
      if (photo && dishId) {
        await uploadDishPhoto(accessToken, dishId, photo.file);
      } else if (dropPhoto && editing?.imageUrl) {
        await removeDishPhoto(accessToken, editing.id);
      }
      toast.success(editing ? `${input.name} updated.` : `${input.name} is on your menu.`);
      onClose();
    } catch (error) {
      toast.error(`${input.name} was saved, but the photo was not: ${getApiErrorMessage(error)}`);
      // A new dish now exists: close so pressing Save again cannot add it twice.
      if (!editing) onClose();
    } finally {
      await onSaved();
      setSaving(false);
    }
  }

  async function remove(): Promise<void> {
    if (!editing) return;
    setSaving(true);
    try {
      await removeDish(accessToken, editing.id);
      toast.success(`${editing.name} removed from your menu.`);
      await onSaved();
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={draft !== null}
      onClose={onClose}
      title={editing ? "Edit dish" : "New dish"}
      footer={
        <div className="flex items-center gap-2">
          {editing ? (
            confirmRemove ? (
              <div className="mr-auto flex items-center gap-1">
                <Button variant="ghost" size="sm" className="text-tomato-600" disabled={saving} onClick={() => void remove()}>
                  <Check size={16} aria-hidden="true" /> Yes, remove
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(false)} aria-label="Keep dish">
                  <X size={16} aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="sm" className="mr-auto text-tomato-600" onClick={() => setConfirmRemove(true)}>
                <Trash2 size={16} aria-hidden="true" /> Remove dish
              </Button>
            )
          ) : (
            <span className="mr-auto" />
          )}
          <Button disabled={saving} onClick={() => void save()}>
            {saving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
            {editing ? "Save changes" : "Add to menu"}
          </Button>
        </div>
      }
    >
      <form className="grid gap-5" onSubmit={(event) => void save(event)}>
        <label className="grid gap-1.5">
          <span className="text-sm font-semibold text-ink-900">Dish name</span>
          <input className={inputClass} value={form.name} maxLength={160} placeholder="e.g. Ndolé with plantain" onChange={(e) => set("name")(e.target.value)} autoFocus />
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm font-semibold text-ink-900">Price (XAF)</span>
          <input
            className={inputClass}
            value={form.price}
            inputMode="numeric"
            placeholder="e.g. 3500"
            onChange={(e) => set("price")(e.target.value.replace(/[^\d]/g, ""))}
          />
          <span className="text-xs text-ink-600">Whole francs, what the customer pays for one portion.</span>
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm font-semibold text-ink-900">Section</span>
          <select className={inputClass} value={form.sectionId} onChange={(e) => set("sectionId")(e.target.value)}>
            {menu.sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm font-semibold text-ink-900">
            Description <span className="font-normal text-ink-400">(optional)</span>
          </span>
          <textarea
            className={`${inputClass} h-28 resize-none py-3`}
            value={form.description}
            maxLength={500}
            placeholder="What's in it, how spicy, portion size…"
            onChange={(e) => set("description")(e.target.value)}
          />
          <span className="text-right text-xs text-ink-400">{form.description.length}/500</span>
        </label>

        <DishPhotoField
          currentUrl={dropPhoto ? null : (editing?.imageUrl ?? null)}
          preview={photo?.preview ?? null}
          name={form.name}
          onPick={(file) => {
            setPhoto({ file, preview: URL.createObjectURL(file) });
            setDropPhoto(false);
          }}
          onRemove={() => {
            setPhoto(null);
            setDropPhoto(true);
          }}
        />
        {/* Lets Enter submit from any field. */}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Sheet>
  );
}

function DishPhotoField({
  currentUrl,
  preview,
  name,
  onPick,
  onRemove,
}: {
  currentUrl: string | null;
  preview: string | null;
  name: string;
  onPick: (file: File) => void;
  onRemove: () => void;
}): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const shown = preview ?? currentUrl;
  const maxMb = dishPhotoMaxBytes / 1024 / 1024;

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    if (!(dishPhotoTypes as readonly string[]).includes(file.type)) {
      toast.error("Use a JPEG, PNG or WebP photo.");
      return;
    }
    if (file.size > dishPhotoMaxBytes) {
      toast.error(`That photo is over ${maxMb} MB. Pick a smaller one.`);
      return;
    }
    onPick(file);
  }

  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-semibold text-ink-900">
        Photo <span className="font-normal text-ink-400">(optional)</span>
      </span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="relative h-24 w-32 shrink-0 overflow-hidden rounded-control border-2 border-dashed border-line bg-leaf-50 transition hover:border-forest-800"
          aria-label={shown ? "Change photo" : "Add a photo"}
        >
          {shown ? (
            <img src={shown} alt={name ? `${name} photo` : "Dish photo"} className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-1 text-sm font-semibold text-forest-800">
              <Camera size={22} aria-hidden="true" /> Add photo
            </span>
          )}
        </button>
        <div className="grid gap-1 text-sm">
          {shown ? (
            <>
              <button type="button" className="text-left font-semibold text-forest-800 hover:underline" onClick={() => input.current?.click()}>
                Change photo
              </button>
              <button
                type="button"
                className="flex items-center gap-1 text-left font-semibold text-tomato-600 hover:underline"
                onClick={onRemove}
              >
                <ImageOff size={15} aria-hidden="true" /> Remove photo
              </button>
            </>
          ) : null}
          <span className="text-xs text-ink-600">JPEG, PNG or WebP, up to {maxMb} MB. A bright, close-up shot works best.</span>
          {preview ? <span className="text-xs font-semibold text-forest-800">New photo. It is saved when you press Save.</span> : null}
        </div>
      </div>
      <input ref={input} type="file" accept={dishPhotoTypes.join(",")} className="hidden" onChange={choose} />
    </div>
  );
}
