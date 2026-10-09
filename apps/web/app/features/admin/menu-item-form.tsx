import { zodResolver } from '@hookform/resolvers/zod';
import {
  fromMinor,
  menuItemInputSchema,
  slugify,
  toMinor,
  type AdminMenuItemDto,
  type CategoryDto,
  type MenuItemInput,
} from '@ember-olive/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
  type UseFormReturn,
} from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '~/components/ui/button';
import { Checkbox, Switch } from '~/components/ui/controls';
import { controlA11y, Field } from '~/components/ui/field';
import { Input, NativeSelect, Textarea } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { DISH_IMAGES } from '~/content/media-library';
import { getErrorMessage, isApiError } from '~/lib/api/errors';
import { dishImage } from '~/lib/media';
import { useSaveMenuItem } from './api';

/* ------------------------------------------------------------------ form model */

const optionSchema = z.object({
  id: z.number().optional(),
  name: z.string(),
  price: z.string(),
  isDefault: z.boolean(),
  isAvailable: z.boolean(),
});
const groupSchema = z.object({
  id: z.number().optional(),
  name: z.string(),
  selectionType: z.enum(['SINGLE', 'MULTIPLE']),
  isRequired: z.boolean(),
  minSelect: z.string(),
  maxSelect: z.string(),
  options: z.array(optionSchema),
});
const baseSchema = z.object({
  categoryId: z.string(),
  name: z.string(),
  slug: z.string(),
  shortDescription: z.string(),
  description: z.string(),
  price: z.string(),
  imageUrl: z.string(),
  imageAlt: z.string(),
  isVegetarian: z.boolean(),
  isVegan: z.boolean(),
  isGlutenFree: z.boolean(),
  spiceLevel: z.string(),
  allergens: z.string(),
  calories: z.string(),
  prepTimeMinutes: z.string(),
  isAvailable: z.boolean(),
  isFeatured: z.boolean(),
  isChefSpecial: z.boolean(),
  optionGroups: z.array(groupSchema),
});
export type MenuItemFormValues = z.infer<typeof baseSchema>;

/** Rupees as typed ("549", "549.50") to paise; NaN for anything else (caught by the schema). */
function rupeesToMinor(value: string) {
  try {
    return value.trim() ? toMinor(value.trim()) : Number.NaN;
  } catch {
    return Number.NaN;
  }
}
const toNumber = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));

export function toMenuItemInput(values: MenuItemFormValues): MenuItemInput {
  return {
    categoryId: Number(values.categoryId) || 0,
    name: values.name,
    slug: values.slug.trim() || undefined,
    shortDescription: values.shortDescription,
    description: values.description,
    priceMinor: rupeesToMinor(values.price),
    imageUrl: values.imageUrl.trim() || null,
    imageAlt: values.imageAlt.trim() || null,
    isVegetarian: values.isVegetarian,
    isVegan: values.isVegan,
    isGlutenFree: values.isGlutenFree,
    spiceLevel: Number(values.spiceLevel),
    allergens: values.allergens
      .split(',')
      .map((allergen) => allergen.trim().toLowerCase())
      .filter(Boolean),
    calories: values.calories.trim() ? toNumber(values.calories) : null,
    prepTimeMinutes: toNumber(values.prepTimeMinutes),
    isAvailable: values.isAvailable,
    isFeatured: values.isFeatured,
    isChefSpecial: values.isChefSpecial,
    optionGroups: values.optionGroups.map((group) => ({
      id: group.id,
      name: group.name,
      selectionType: group.selectionType,
      isRequired: group.isRequired,
      minSelect: toNumber(group.minSelect),
      maxSelect: group.selectionType === 'SINGLE' ? 1 : toNumber(group.maxSelect),
      options: group.options.map((option) => ({
        id: option.id,
        name: option.name,
        priceDeltaMinor: option.price.trim() ? rupeesToMinor(option.price) : 0,
        isDefault: option.isDefault,
        isAvailable: option.isAvailable,
      })),
    })),
  };
}

/** API/schema paths (priceMinor, …priceDeltaMinor) to form field names (price). */
export function toFormPath(path: string): string {
  return path.replace(/priceDeltaMinor$/, 'price').replace(/^priceMinor$/, 'price');
}

const RUPEES = /^\d+(\.\d{1,2})?$/;
const RUPEES_HINT = 'Use rupees with up to two decimals, e.g. 349 or 349.50';

/** The raw text typed into a price field, for a clearer message than "Enter an amount". */
function rawPrice(values: MenuItemFormValues, path: PropertyKey[]): string | undefined {
  if (path[0] === 'priceMinor') return values.price;
  if (path[0] === 'optionGroups' && path[4] === 'priceDeltaMinor') {
    return values.optionGroups[Number(path[1])]?.options[Number(path[3])]?.price;
  }
  return undefined;
}

/** Client validation = the API's own schema, applied to the converted values. */
export const menuItemFormSchema = baseSchema.superRefine((values, ctx) => {
  const result = menuItemInputSchema.safeParse(toMenuItemInput(values));
  if (result.success) return;
  for (const issue of result.error.issues) {
    const raw = rawPrice(values, issue.path)?.trim();
    const message = raw && !RUPEES.test(raw) ? RUPEES_HINT : issue.message;
    ctx.addIssue({
      code: 'custom',
      path: toFormPath(issue.path.map(String).join('.')).split('.'),
      message,
    });
  }
});

export function formValuesFromItem(
  item: AdminMenuItemDto | null,
  categories: CategoryDto[],
): MenuItemFormValues {
  if (!item) {
    return {
      categoryId: String(categories[0]?.id ?? ''),
      name: '',
      slug: '',
      shortDescription: '',
      description: '',
      price: '',
      imageUrl: '',
      imageAlt: '',
      isVegetarian: false,
      isVegan: false,
      isGlutenFree: false,
      spiceLevel: '0',
      allergens: '',
      calories: '',
      prepTimeMinutes: '15',
      isAvailable: true,
      isFeatured: false,
      isChefSpecial: false,
      optionGroups: [],
    };
  }
  const rupees = (minor: number) => fromMinor(minor).replace(/\.00$/, '');
  return {
    categoryId: String(item.category.id),
    name: item.name,
    slug: item.slug,
    shortDescription: item.shortDescription,
    description: item.description,
    price: rupees(item.priceMinor),
    imageUrl: item.imageUrl ?? '',
    imageAlt: item.imageAlt ?? '',
    isVegetarian: item.isVegetarian,
    isVegan: item.isVegan,
    isGlutenFree: item.isGlutenFree,
    spiceLevel: String(item.spiceLevel),
    allergens: item.allergens.join(', '),
    calories: item.calories === null ? '' : String(item.calories),
    prepTimeMinutes: String(item.prepTimeMinutes),
    isAvailable: item.isAvailable,
    isFeatured: item.isFeatured,
    isChefSpecial: item.isChefSpecial,
    optionGroups: item.optionGroups.map((group) => ({
      id: group.id,
      name: group.name,
      selectionType: group.selectionType,
      isRequired: group.isRequired,
      minSelect: String(group.minSelect),
      maxSelect: String(group.maxSelect),
      options: group.options.map((option) => ({
        id: option.id,
        name: option.name,
        price: option.priceDeltaMinor ? rupees(option.priceDeltaMinor) : '',
        isDefault: option.isDefault,
        isAvailable: option.isAvailable,
      })),
    })),
  };
}

/* ------------------------------------------------------------------ pieces */

type Form = UseFormReturn<MenuItemFormValues>;

function errorAt(form: Form, path: string): string | undefined {
  const parts = path.split('.');
  let node: unknown = form.formState.errors;
  for (const part of parts) node = (node as Record<string, unknown> | undefined)?.[part];
  return (node as { message?: string } | undefined)?.message;
}

function TextField({
  form,
  name,
  label,
  hint,
  optional,
  ...input
}: {
  form: Form;
  name: FieldPath<MenuItemFormValues>;
  label: string;
  hint?: string;
  optional?: boolean;
} & Omit<ComponentProps<typeof Input>, 'name' | 'form'>) {
  const id = `dish-${name.replaceAll('.', '-')}`;
  const error = errorAt(form, name);
  return (
    <Field id={id} label={label} hint={hint} optional={optional} error={error}>
      <Input {...controlA11y(id, error, hint)} {...input} {...form.register(name)} />
    </Field>
  );
}

function ToggleRow({
  form,
  name,
  label,
}: {
  form: Form;
  name: FieldPath<MenuItemFormValues>;
  label: string;
}) {
  const value = useWatch({ control: form.control, name }) as boolean;
  const id = `dish-${name}`;
  return (
    <div className="flex items-center gap-3">
      <Switch
        id={id}
        checked={value}
        onCheckedChange={(checked) => form.setValue(name, checked, { shouldDirty: true })}
      />
      <Label htmlFor={id} className="font-medium">
        {label}
      </Label>
    </div>
  );
}

function OptionRow({
  form,
  groupIndex,
  optionIndex,
  onRemove,
}: {
  form: Form;
  groupIndex: number;
  optionIndex: number;
  onRemove: () => void;
}) {
  const base = `optionGroups.${groupIndex}.options.${optionIndex}` as const;
  const isDefault = useWatch({ control: form.control, name: `${base}.isDefault` });
  const isAvailable = useWatch({ control: form.control, name: `${base}.isAvailable` });
  const nameError = errorAt(form, `${base}.name`);
  const priceError = errorAt(form, `${base}.price`);
  const label = `Option ${optionIndex + 1}`;
  return (
    <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[1fr_8rem_auto_auto_auto] sm:items-center">
      <div className="col-span-2 sm:col-span-1">
        <Input
          aria-label={`${label} name`}
          aria-invalid={nameError ? true : undefined}
          placeholder="e.g. 12-inch"
          className="h-10"
          {...form.register(`${base}.name`)}
        />
        {nameError ? <p className="mt-1 text-xs text-destructive">{nameError}</p> : null}
      </div>
      <div>
        <Input
          aria-label={`${label} extra price in rupees`}
          aria-invalid={priceError ? true : undefined}
          inputMode="decimal"
          placeholder="0"
          className="h-10"
          {...form.register(`${base}.price`)}
        />
        {priceError ? <p className="mt-1 text-xs text-destructive">{priceError}</p> : null}
      </div>
      <Checkbox
        aria-label={`${label} selected by default`}
        checked={isDefault}
        onCheckedChange={(checked) =>
          form.setValue(`${base}.isDefault`, checked === true, { shouldDirty: true })
        }
      />
      <Switch
        aria-label={`${label} in stock`}
        checked={isAvailable}
        onCheckedChange={(checked) =>
          form.setValue(`${base}.isAvailable`, checked, { shouldDirty: true })
        }
      />
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        onClick={onRemove}
        aria-label={`Remove ${label.toLowerCase()}`}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  );
}

function OptionRows({ form, groupIndex }: { form: Form; groupIndex: number }) {
  const options = useFieldArray({
    control: form.control,
    name: `optionGroups.${groupIndex}.options`,
  });
  const groupError = errorAt(form, `optionGroups.${groupIndex}.options`);
  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[1fr_8rem_auto_auto_auto] gap-3 text-xs font-semibold text-charcoal-600 sm:grid">
        <span>Option</span>
        <span>Extra price (₹)</span>
        <span>Default</span>
        <span>In stock</span>
        <span className="sr-only">Remove</span>
      </div>
      {options.fields.map((option, optionIndex) => (
        <OptionRow
          key={option.id}
          form={form}
          groupIndex={groupIndex}
          optionIndex={optionIndex}
          onRemove={() => options.remove(optionIndex)}
        />
      ))}
      {groupError ? <p className="text-xs text-destructive">{groupError}</p> : null}
      <Button
        type="button"
        size="sm"
        variant="subtle"
        onClick={() => options.append({ name: '', price: '', isDefault: false, isAvailable: true })}
      >
        <Plus aria-hidden="true" /> Add option
      </Button>
    </div>
  );
}

function OptionGroups({ form }: { form: Form }) {
  const groups = useFieldArray({ control: form.control, name: 'optionGroups' });
  const types = useWatch({ control: form.control, name: 'optionGroups' });
  return (
    <div className="space-y-5">
      {groups.fields.map((group, index) => {
        const single = types?.[index]?.selectionType === 'SINGLE';
        return (
          <fieldset key={group.id} className="space-y-4 rounded-xl border border-sand-300 p-4">
            <legend className="px-1 text-sm font-semibold">Option group {index + 1}</legend>
            <div className="grid gap-4 sm:grid-cols-[1fr_10rem_6rem_6rem]">
              <TextField
                form={form}
                name={`optionGroups.${index}.name`}
                label="Name"
                placeholder="e.g. Size"
              />
              <div className="space-y-2">
                <Label htmlFor={`group-${index}-type`}>Choice</Label>
                <NativeSelect
                  id={`group-${index}-type`}
                  className="h-12"
                  {...form.register(`optionGroups.${index}.selectionType`)}
                >
                  <option value="SINGLE">Pick one</option>
                  <option value="MULTIPLE">Pick several</option>
                </NativeSelect>
              </div>
              <TextField
                form={form}
                name={`optionGroups.${index}.minSelect`}
                label="Min"
                inputMode="numeric"
              />
              <TextField
                form={form}
                name={`optionGroups.${index}.maxSelect`}
                label="Max"
                inputMode="numeric"
                disabled={single}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ToggleRow
                form={form}
                name={`optionGroups.${index}.isRequired`}
                label="Guests must choose"
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => groups.remove(index)}
              >
                <Trash2 aria-hidden="true" /> Remove group
              </Button>
            </div>
            <OptionRows form={form} groupIndex={index} />
          </fieldset>
        );
      })}
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          groups.append({
            name: '',
            selectionType: 'SINGLE',
            isRequired: true,
            minSelect: '1',
            maxSelect: '1',
            options: [{ name: '', price: '', isDefault: true, isAvailable: true }],
          })
        }
      >
        <Plus aria-hidden="true" /> Add option group
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ form */

export function MenuItemForm({
  item,
  categories,
}: {
  item: AdminMenuItemDto | null;
  categories: CategoryDto[];
}) {
  const navigate = useNavigate();
  const save = useSaveMenuItem();
  const [slugTouched, setSlugTouched] = useState(Boolean(item));
  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(menuItemFormSchema),
    defaultValues: formValuesFromItem(item, categories),
  });
  const imageUrl = useWatch({ control: form.control, name: 'imageUrl' });
  const slug = useWatch({ control: form.control, name: 'slug' });
  const preview = dishImage(imageUrl, '20rem');
  const nameField = form.register('name');

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({ id: item?.id, input: toMenuItemInput(values) });
      toast.success(item ? `${saved.name} updated` : `${saved.name} added to the menu`);
      await navigate('/admin/menu');
    } catch (error) {
      if (isApiError(error) && error.details.length) {
        let first = true;
        for (const detail of error.details) {
          form.setError(
            toFormPath(detail.path) as FieldPath<MenuItemFormValues>,
            { message: detail.message },
            { shouldFocus: first },
          );
          first = false;
        }
      } else if (isApiError(error) && error.code === 'SLUG_TAKEN') {
        form.setError('slug', { message: error.message }, { shouldFocus: true });
      } else {
        toast.error('Could not save the dish', { description: getErrorMessage(error) });
      }
    }
  });

  const section = 'space-y-5 rounded-2xl border border-sand-300 bg-paper p-5 sm:p-7';
  const categoryError = errorAt(form, 'categoryId');

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]"
    >
      <div className="space-y-6">
        <section className={section} aria-labelledby="basics-heading">
          <h2 id="basics-heading" className="font-semibold">
            Basics
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="dish-name" label="Dish name" error={errorAt(form, 'name')}>
              <Input
                {...controlA11y('dish-name', errorAt(form, 'name'))}
                {...nameField}
                onChange={(event) => {
                  void nameField.onChange(event);
                  if (!slugTouched) form.setValue('slug', slugify(event.target.value));
                }}
              />
            </Field>
            <Field
              id="dish-slug"
              label="URL slug"
              error={errorAt(form, 'slug')}
              hint={`/menu/${slug || '…'}`}
            >
              <Input
                {...controlA11y('dish-slug', errorAt(form, 'slug'), 'slug')}
                {...form.register('slug', { onChange: () => setSlugTouched(true) })}
              />
            </Field>
            <Field id="dish-category" label="Category" error={categoryError}>
              <NativeSelect
                {...controlA11y('dish-category', categoryError)}
                {...form.register('categoryId')}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {category.isActive ? '' : ' (hidden)'}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <TextField
              form={form}
              name="price"
              label="Price (₹)"
              inputMode="decimal"
              placeholder="549"
            />
          </div>
          <Field
            id="dish-short"
            label="Short description"
            error={errorAt(form, 'shortDescription')}
            hint="Shown on menu cards (max 255 characters)."
          >
            <Input
              {...controlA11y('dish-short', errorAt(form, 'shortDescription'))}
              maxLength={255}
              {...form.register('shortDescription')}
            />
          </Field>
          <Field
            id="dish-description"
            label="Full description"
            error={errorAt(form, 'description')}
          >
            <Textarea
              {...controlA11y('dish-description', errorAt(form, 'description'))}
              rows={4}
              {...form.register('description')}
            />
          </Field>
        </section>

        <section className={section} aria-labelledby="diet-heading">
          <h2 id="diet-heading" className="font-semibold">
            Dietary information
          </h2>
          <div className="flex flex-wrap gap-6">
            <ToggleRow form={form} name="isVegetarian" label="Vegetarian" />
            <ToggleRow form={form} name="isVegan" label="Vegan" />
            <ToggleRow form={form} name="isGlutenFree" label="Gluten-free" />
          </div>
          {errorAt(form, 'isVegetarian') ? (
            <p className="text-sm text-destructive">{errorAt(form, 'isVegetarian')}</p>
          ) : null}
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="dish-spice">Spice level</Label>
              <NativeSelect id="dish-spice" {...form.register('spiceLevel')}>
                <option value="0">Not spicy</option>
                <option value="1">Mild</option>
                <option value="2">Medium</option>
                <option value="3">Hot</option>
              </NativeSelect>
            </div>
            <TextField
              form={form}
              name="calories"
              label="Calories (kcal)"
              optional
              inputMode="numeric"
            />
            <TextField
              form={form}
              name="prepTimeMinutes"
              label="Prep time (min)"
              inputMode="numeric"
            />
          </div>
          <TextField
            form={form}
            name="allergens"
            label="Allergens"
            optional
            hint="Comma-separated, e.g. gluten, dairy, nuts"
          />
        </section>

        <section className={section} aria-labelledby="options-heading">
          <div>
            <h2 id="options-heading" className="font-semibold">
              Customisation
            </h2>
            <p className="text-sm text-charcoal-600">
              Sizes, spice levels, add-ons. Prices are added to the base price.
            </p>
          </div>
          <OptionGroups form={form} />
        </section>
      </div>

      <aside className="space-y-6 xl:sticky xl:top-24">
        <section className={section} aria-labelledby="image-heading">
          <h2 id="image-heading" className="font-semibold">
            Photo
          </h2>
          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-sand">
            {preview ? (
              <img src={preview.src} alt="Preview" className="size-full object-cover" />
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="dish-library">Choose from the photo library</Label>
            <NativeSelect
              id="dish-library"
              value={DISH_IMAGES.includes(imageUrl as (typeof DISH_IMAGES)[number]) ? imageUrl : ''}
              onChange={(event) =>
                form.setValue('imageUrl', event.target.value, { shouldDirty: true })
              }
            >
              <option value="">Custom URL…</option>
              {DISH_IMAGES.map((url) => (
                <option key={url} value={url}>
                  {url.replace('/media/dishes/', '').replace('-1100.webp', '').replaceAll('-', ' ')}
                </option>
              ))}
            </NativeSelect>
          </div>
          <TextField
            form={form}
            name="imageUrl"
            label="Image URL"
            optional
            placeholder="/media/dishes/… or https://…"
          />
          <TextField form={form} name="imageAlt" label="Image description (alt text)" optional />
        </section>
        <section className={section} aria-labelledby="visibility-heading">
          <h2 id="visibility-heading" className="font-semibold">
            Visibility
          </h2>
          <ToggleRow form={form} name="isAvailable" label="Available to order" />
          <ToggleRow form={form} name="isFeatured" label="Featured on the home page" />
          <ToggleRow form={form} name="isChefSpecial" label="Chef recommends" />
        </section>
        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={() => void navigate('/admin/menu')}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="ember"
            className="flex-1"
            loading={form.formState.isSubmitting}
          >
            {item ? 'Save changes' : 'Add to menu'}
          </Button>
        </div>
      </aside>
    </form>
  );
}
