import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiProblem, apiUrl } from '../../../core/http/api';
import { AdminApi } from '../admin-api.service';
import { Field, Item, Option, ResourceKey, SCHEMAS } from '../resource-schemas';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** One screen that lists, adds, edits and deletes any catalogue resource described in resource-schemas. */
@Component({
  selector: 'app-resource-manager',
  templateUrl: './resource-manager.html',
  styleUrl: './resource-manager.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResourceManager {
  private readonly api = inject(AdminApi);

  /** Bound from the route's data (see admin.routes.ts). */
  readonly resource = input.required<ResourceKey>();

  protected readonly schema = computed(() => SCHEMAS[this.resource()]);
  protected readonly items = signal<Item[]>([]);
  protected readonly brands = signal<Item[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly search = signal('');
  protected readonly brandFilter = signal('');

  /** null = showing the list; 'new' = adding; otherwise the id being edited. */
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal<Item>({});
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly notice = signal('');

  protected readonly visible = computed(() => {
    const q = this.search().trim().toLowerCase();
    const brand = this.brandFilter();
    const s = this.schema();
    return this.items().filter((item) => {
      if (brand && item['brandId'] !== brand) {
        return false;
      }
      return !q || `${s.primary(item)} ${s.secondary(item)}`.toLowerCase().includes(q);
    });
  });

  protected readonly needsBrands = computed(() => this.schema().fields.some((f) => f.optionsFrom === 'brands'));

  constructor() {
    effect(() => {
      this.resource();
      untracked(() => {
        this.editing.set(null);
        this.search.set('');
        this.brandFilter.set('');
        this.notice.set('');
        void this.load();
      });
    });
  }

  // ----- list -----

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const key = this.resource();
      const [items, brands] = await Promise.all([
        firstValueFrom(this.api.list(key)),
        this.needsBrands() ? firstValueFrom(this.api.list('brands')) : Promise.resolve([] as Item[]),
      ]);
      if (key === this.resource()) {
        this.items.set(items);
        this.brands.set(brands);
      }
    } catch (e) {
      this.loadError.set(problemText(e, 'Could not load the list.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected thumb(item: Item): string | null {
    const url = item['thumbUrl'];
    return typeof url === 'string' ? url : null;
  }

  protected colour(item: Item): string {
    const c = item['baseColour'];
    return typeof c === 'string' && HEX.test(c) ? c : '#e5e5ea';
  }

  protected isLive(item: Item): boolean {
    return item['active'] === true;
  }

  protected id(item: Item): string {
    return String(item['id']);
  }

  // ----- form -----

  protected startNew(): void {
    const draft: Item = {};
    for (const f of this.schema().fields) {
      draft[f.key] = f.initial ?? (f.type === 'checkbox' ? false : null);
    }
    if (this.resource() === 'fabrics' && this.brandFilter()) {
      draft['brandId'] = this.brandFilter();
    }
    this.begin('new', draft);
  }

  protected startEdit(item: Item): void {
    const draft: Item = {};
    for (const f of this.schema().fields) {
      draft[f.key] = item[f.key] ?? (f.type === 'checkbox' ? false : null);
    }
    this.begin(this.id(item), draft);
  }

  private begin(target: string, draft: Item): void {
    this.draft.set(draft);
    this.fieldErrors.set({});
    this.formError.set('');
    this.notice.set('');
    this.editing.set(target);
    queueMicrotask(() => document.getElementById('resource-form-title')?.focus());
  }

  protected cancel(): void {
    this.editing.set(null);
  }

  protected options(field: Field): readonly Option[] {
    if (field.optionsFrom === 'brands') {
      return this.brands().map((b) => ({ value: this.id(b), label: String(b['name']) }));
    }
    return field.options ?? [];
  }

  protected text(key: string): string {
    const v = this.draft()[key];
    return v === null || v === undefined ? '' : String(v);
  }

  protected flag(key: string): boolean {
    return this.draft()[key] === true;
  }

  protected set(key: string, value: unknown): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
    if (this.fieldErrors()[key]) {
      this.fieldErrors.update((e) => ({ ...e, [key]: '' }));
    }
  }

  protected setNumber(key: string, raw: string): void {
    const trimmed = raw.trim();
    this.set(key, trimmed === '' ? null : Number(trimmed));
  }

  protected hasColour(key: string): boolean {
    return HEX.test(this.text(key));
  }

  protected previewUrl(): string | null {
    const id = this.draft()['imageId'];
    return typeof id === 'string' && id ? apiUrl(`/public/media/${id}/thumb`) : null;
  }

  protected async onFile(input: HTMLInputElement, key: string): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.fieldErrors.update((e) => ({ ...e, [key]: 'Choose a JPEG or PNG picture.' }));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      this.fieldErrors.update((e) => ({ ...e, [key]: 'That picture is larger than 8 MB.' }));
      return;
    }
    this.uploading.set(true);
    this.fieldErrors.update((e) => ({ ...e, [key]: '' }));
    try {
      const result = await firstValueFrom(this.api.upload(file));
      this.set(key, result.id);
    } catch (e) {
      this.fieldErrors.update((errs) => ({ ...errs, [key]: problemText(e, 'The picture could not be uploaded.') }));
    } finally {
      this.uploading.set(false);
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving() || this.uploading()) {
      return;
    }
    const errors = this.validate();
    this.fieldErrors.set(errors);
    if (Object.values(errors).some(Boolean)) {
      this.formError.set('Please fix the highlighted fields.');
      return;
    }
    this.formError.set('');
    this.saving.set(true);
    const body = this.payload();
    try {
      const key = this.resource();
      const target = this.editing();
      if (target === 'new') {
        await firstValueFrom(this.api.create(key, body));
      } else if (target) {
        await firstValueFrom(this.api.update(key, target, body));
      }
      this.notice.set(target === 'new' ? `Added the ${this.schema().singular}.` : 'Saved.');
      this.editing.set(null);
      await this.load();
    } catch (e) {
      const problem = e as ApiProblem;
      if (problem.errors) {
        this.fieldErrors.set(problem.errors);
      }
      this.formError.set(problemText(e, 'Could not save. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  private validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    const d = this.draft();
    for (const f of this.schema().fields) {
      const v = d[f.key];
      const empty = v === null || v === undefined || v === '';
      if (f.required && empty) {
        errors[f.key] = 'Required.';
        continue;
      }
      if (empty) {
        continue;
      }
      if ((f.type === 'number' || f.type === 'money') && typeof v === 'number') {
        if (!Number.isFinite(v)) {
          errors[f.key] = 'Enter a number.';
        } else if (f.min !== undefined && v < f.min) {
          errors[f.key] = `Must be at least ${f.min}.`;
        } else if (f.max !== undefined && v > f.max) {
          errors[f.key] = `Must be at most ${f.max}.`;
        }
      }
      if ((f.type === 'text' || f.type === 'textarea') && f.max && String(v).length > f.max) {
        errors[f.key] = `Keep it under ${f.max} characters.`;
      }
      if (f.type === 'colour' && !HEX.test(String(v))) {
        errors[f.key] = 'Choose a colour.';
      }
    }
    return errors;
  }

  private payload(): Item {
    const body: Item = {};
    for (const f of this.schema().fields) {
      const v = this.draft()[f.key];
      if (f.type === 'checkbox') {
        body[f.key] = v === true;
      } else if (v === '' || v === undefined) {
        body[f.key] = null;
      } else {
        body[f.key] = v;
      }
    }
    return body;
  }

  // ----- delete -----

  protected async remove(item: Item): Promise<void> {
    try {
      await firstValueFrom(this.api.remove(this.resource(), this.id(item)));
      this.notice.set(`Deleted "${this.schema().primary(item)}".`);
      this.confirmDelete.set(null);
      await this.load();
    } catch (e) {
      this.confirmDelete.set(null);
      this.loadError.set(problemText(e, 'Could not delete.'));
    }
  }
}

function problemText(error: unknown, fallback: string): string {
  const p = error as Partial<ApiProblem> | null;
  return p?.detail ?? fallback;
}
