import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { bookName } from '../../../core/config/book';
import { ApiProblem, apiUrl } from '../../../core/http/api';
import { AdminApi } from '../admin-api.service';
import { Field, Item, Option, ResourceKey, SCHEMAS } from '../resource-schemas';
import { BULK_LIMIT, BulkRow, fileProblem, fromFileName, inBatches } from './bulk-rows';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** One screen that lists, adds, edits and deletes any catalogue resource described in resource-schemas. */
@Component({
  selector: 'app-resource-manager',
  imports: [NgTemplateOutlet],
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

  /** null = showing the list; 'new' = adding one; 'bulk' = adding many from photos; otherwise the id being edited. */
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

  /** What "New" was copied from, when it was started with Duplicate. */
  protected readonly copyOf = signal('');
  /** Photos waiting in "Add many", one item each. */
  protected readonly rows = signal<BulkRow[]>([]);
  protected readonly dragOver = signal(false);
  protected readonly bulkCode = computed(() => this.schema().bulk?.code ?? null);
  protected readonly rowsLeft = computed(() => this.rows().filter((r) => r.state !== 'done').length);
  private nextRow = 1;

  /**
   * The fields on the form. "Add many" leaves out what differs from one item to the next: the name and
   * book number (typed per photo), the photo, the stock count, and colours (taken from each photo).
   */
  protected readonly formFields = computed(() => {
    const fields = this.schema().fields;
    if (this.editing() !== 'bulk') {
      return fields;
    }
    const own = new Set(['name', 'imageId', 'stockMetres', 'colourName', this.bulkCode() ?? '']);
    return fields.filter((f) => !own.has(f.key) && f.type !== 'colour');
  });

  /** The form's everyday fields, and the details most items do not need (shown under "More details"). */
  protected readonly mainFields = computed(() => this.formFields().filter((f) => !f.advanced));
  protected readonly moreFields = computed(() => this.formFields().filter((f) => f.advanced));
  /** "More details" starts open when it already holds something, or something in it needs fixing. */
  protected readonly moreOpen = computed(() => this.moreFields().some((f) => {
    const v = this.draft()[f.key];
    return !!this.fieldErrors()[f.key] || (v !== null && v !== undefined && v !== '');
  }));

  /** The field that names the book an item comes from, if this kind of stock has one. */
  private readonly bookKey = computed(() => this.schema().fields.find((f) => f.book)?.key ?? null);
  /** Every book already used, for the list offered under the Book box. */
  protected readonly books = computed(() => {
    const key = this.bookKey();
    const names = key ? this.items().map((i) => String(i[key] ?? '').trim()).filter(Boolean) : [];
    return [...new Set(names)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  });
  /** Says what was filled in from a book, so nothing changes on the form without being pointed out. */
  protected readonly bookNote = signal('');
  /** What the chosen book filled in, so it can be taken back if the book is changed. */
  private fromBook: Record<string, unknown> = {};

  protected readonly needsBrands = computed(() => this.schema().fields.some((f) => f.optionsFrom === 'brands'));

  constructor() {
    effect(() => {
      this.resource();
      untracked(() => {
        this.editing.set(null);
        this.clearRows();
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

  /** Opens "New" filled in from an existing item, for the next one from the same book. The photo and stock are its own. */
  protected duplicate(item: Item): void {
    const draft: Item = {};
    for (const f of this.schema().fields) {
      draft[f.key] = item[f.key] ?? (f.type === 'checkbox' ? false : null);
    }
    draft['imageId'] = null;
    if ('stockMetres' in draft) {
      draft['stockMetres'] = null;
    }
    this.begin('new', draft);
    this.copyOf.set(this.schema().primary(item));
  }

  /** Opens "Add many": the details every item shares, then one photo per item. */
  protected startBulk(): void {
    const draft: Item = {};
    for (const f of this.schema().fields) {
      draft[f.key] = f.initial ?? (f.type === 'checkbox' ? false : null);
    }
    if (this.resource() === 'fabrics' && this.brandFilter()) {
      draft['brandId'] = this.brandFilter();
    }
    this.clearRows();
    this.begin('bulk', draft);
  }

  protected addFiles(list: FileList | null | undefined): void {
    const files = Array.from(list ?? []);
    const room = BULK_LIMIT - this.rows().length;
    const good = files.filter((f) => !fileProblem(f));
    const taken = good.slice(0, Math.max(room, 0));
    const skipped = files.length - good.length;
    const over = good.length - taken.length;
    const rows = taken.map((file): BulkRow => {
      const read = fromFileName(file.name);
      return { id: this.nextRow++, file, preview: URL.createObjectURL(file), name: read.name, code: this.bulkCode() ? read.code : '', imageId: null, state: 'waiting', error: '' };
    });
    this.rows.update((r) => [...r, ...rows]);
    this.formError.set([
      skipped ? `${skipped} file${skipped === 1 ? ' was' : 's were'} left out: only JPEG or PNG pictures up to 8 MB can be added.` : '',
      over ? `Only ${BULK_LIMIT} photos can be added in one go; ${over} were left out. Add them next.` : '',
    ].filter(Boolean).join(' '));
  }

  protected onPick(input: HTMLInputElement): void {
    this.addFiles(input.files);
    input.value = '';
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    if (!this.saving()) {
      this.addFiles(event.dataTransfer?.files);
    }
  }

  protected setRow(id: number, change: Partial<BulkRow>): void {
    this.rows.update((rows) => rows.map((r) => (r.id === id ? { ...r, ...change } : r)));
  }

  protected dropRow(row: BulkRow): void {
    URL.revokeObjectURL(row.preview);
    this.rows.update((rows) => rows.filter((r) => r.id !== row.id));
  }

  private clearRows(): void {
    this.rows().forEach((r) => URL.revokeObjectURL(r.preview));
    this.rows.set([]);
  }

  /** Uploads each photo and adds its item, three at a time. Whatever fails stays in the list to be tried again. */
  private async saveBulk(): Promise<void> {
    const errors = this.validate();
    this.fieldErrors.set(errors);
    const waiting = this.rows().filter((r) => r.state !== 'done');
    if (Object.values(errors).some(Boolean)) {
      this.formError.set('Please fix the highlighted fields.');
      return;
    }
    if (!waiting.length) {
      this.formError.set('Add at least one photo.');
      return;
    }
    if (waiting.some((r) => !r.name.trim())) {
      this.formError.set('Every photo needs a name.');
      return;
    }
    this.formError.set('');
    this.saving.set(true);
    const key = this.resource();
    const shared = this.payload();
    const code = this.bulkCode();
    await inBatches(waiting, 3, async (row) => {
      this.setRow(row.id, { state: 'working', error: '' });
      try {
        const current = this.rows().find((r) => r.id === row.id) ?? row;
        const imageId = current.imageId ?? (await firstValueFrom(this.api.upload(row.file))).id;
        this.setRow(row.id, { imageId });
        await firstValueFrom(this.api.create(key, { ...shared, name: current.name.trim(), imageId, ...(code ? { [code]: current.code.trim() || null } : {}) }));
        this.setRow(row.id, { state: 'done' });
      } catch (e) {
        this.setRow(row.id, { state: 'failed', error: problemText(e, 'Could not be added.') });
      }
    });
    this.saving.set(false);
    const failed = this.rows().filter((r) => r.state === 'failed').length;
    const added = waiting.length - failed;
    if (failed) {
      // Keep only what still needs attention on screen.
      this.rows().filter((r) => r.state === 'done').forEach((r) => URL.revokeObjectURL(r.preview));
      this.rows.update((rows) => rows.filter((r) => r.state !== 'done'));
      this.formError.set(`${added} added. ${failed} could not be added: see the note beside each, then press the button again to retry.`);
      void this.load();
      return;
    }
    this.clearRows();
    this.notice.set(`Added ${added} ${added === 1 ? this.schema().singular : this.schema().title.toLowerCase()}.`);
    this.editing.set(null);
    await this.load();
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
    this.copyOf.set('');
    this.bookNote.set('');
    this.fromBook = {};
    this.editing.set(target);
    queueMicrotask(() => document.getElementById('resource-form-title')?.focus());
  }

  protected cancel(): void {
    if (this.saving()) {
      return;
    }
    this.clearRows();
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

  /**
   * Sets the book. When adding (not editing) and the book is one already in the list, whatever the form still has
   * empty is filled in from the newest item of that book: its description, price and the other shared details.
   * Nothing already typed is changed, and the item's own number, photo and stock are never copied.
   */
  protected setBook(key: string, value: string): void {
    this.set(key, value);
    this.bookNote.set('');
    const target = this.editing();
    const name = value.trim().toLowerCase();
    if (target !== 'new' && target !== 'bulk') {
      return;
    }
    // What an earlier book filled in, and nobody has changed since, is taken back first: typing "Book 1" on the
    // way to "Book 12" must not leave Book 1's price behind.
    const draft = { ...this.draft() };
    for (const f of this.formFields()) {
      if (f.key in this.fromBook && draft[f.key] === this.fromBook[f.key]) {
        draft[f.key] = f.initial ?? null;
      }
    }
    this.fromBook = {};
    this.draft.set(draft);
    const brand = draft['brandId'];
    const sameBook = this.items().filter((i) => String(i[key] ?? '').trim().toLowerCase() === name);
    // A cloth book belongs to a brand: prefer the book of the brand already chosen.
    const source = name ? sameBook.find((i) => !brand || i['brandId'] === brand) ?? sameBook[0] : undefined;
    if (!source) {
      return;
    }
    const own = new Set(['name', 'imageId', 'stockMetres', 'active', key]);
    const filled: string[] = [];
    for (const f of this.formFields()) {
      const current = draft[f.key];
      const value = source[f.key];
      const empty = current === null || current === undefined || current === '';
      // A choice that only has its starting value (such as "Used for") follows the book too.
      const untouched = f.initial !== undefined && current === f.initial;
      if (own.has(f.key) || f.type === 'checkbox' || f.type === 'colour' || value === null || value === undefined || value === '' || value === current) {
        continue;
      }
      if (empty || untouched) {
        draft[f.key] = value;
        this.fromBook[f.key] = value;
        filled.push(f.label.replace(/ \(.*\)$/, '').toLowerCase());
      }
    }
    if (filled.length) {
      this.draft.set(draft);
      this.bookNote.set(`Filled in from ${bookName(String(source[key]))}: ${filled.join(', ')}. Change anything that differs for this one.`);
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
    if (this.editing() === 'bulk') {
      return this.saveBulk();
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
    for (const f of this.formFields()) {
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
    for (const f of this.formFields()) {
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
