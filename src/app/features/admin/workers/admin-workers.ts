import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiProblem } from '../../../core/http/api';
import { AdminDesk } from '../admin-desk.service';
import { Worker } from '../workshop';

/**
 * The workshop's workers: the people garments are given to. An admin adds a name here and it can be chosen on
 * any order. Workers do not sign in; a worker who has left is switched off, and stays on the garments they made.
 */
@Component({
  selector: 'app-admin-workers',
  template: `
    <header class="pg__head">
      <div>
        <h1>Workers</h1>
        <p>The people who make the garments. Add a worker here, then give them garments on any order. Workers do not sign in.</p>
      </div>
    </header>

    <form class="card card-body mb-3" (submit)="add($event, name)">
      <label class="form-label" for="w-name">Add a worker</label>
      <div class="input-group" style="max-width: 460px">
        <input class="form-control" id="w-name" #name type="text" maxlength="80" placeholder="Name, for example Hasnain" autocomplete="off" />
        <button type="submit" class="btn btn-primary" [disabled]="busy()">Add</button>
      </div>
      @if (error()) { <p class="text-danger small mt-2 mb-0" role="alert">{{ error() }}</p> }
    </form>

    @if (workers(); as list) {
      @if (list.length) {
        <div class="card table-responsive">
          <table class="table align-middle mb-0">
            <thead><tr><th>Name</th><th>On the list</th><th></th></tr></thead>
            <tbody>
              @for (w of list; track w.id) {
                <tr>
                  <td style="max-width: 320px"><input class="form-control" #n type="text" maxlength="80" [value]="w.name" [attr.aria-label]="'Name of ' + w.name" (change)="rename(w, n.value)" /></td>
                  <td><span class="badge rounded-pill" [class.text-bg-success]="w.active" [class.text-bg-secondary]="!w.active">{{ w.active ? 'Yes' : 'Switched off' }}</span></td>
                  <td class="text-end"><button type="button" class="btn btn-light border btn-sm" [disabled]="busy()" (click)="toggle(w)">{{ w.active ? 'Switch off' : 'Switch on' }}</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="empty card card-body">No workers yet. Add the first one above.</p>
      }
    } @else {
      <p class="empty card card-body">{{ failed() ? 'The workers could not be loaded. Refresh the page to try again.' : 'Loading…' }}</p>
    }
  `,
  styleUrl: '../admin-ui.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminWorkers {
  private readonly desk = inject(AdminDesk);
  protected readonly workers = signal<Worker[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.workers.set(await this.desk.workers());
    } catch {
      this.failed.set(true);
    }
  }

  protected add(event: Event, box: HTMLInputElement): void {
    event.preventDefault();
    if (!box.value.trim()) {
      this.error.set("Type the worker's name first.");
      return;
    }
    void this.change(async () => {
      await this.desk.addWorker(box.value);
      box.value = '';
    });
  }

  protected rename(w: Worker, name: string): void {
    if (name.trim() && name.trim() !== w.name) {
      void this.change(() => this.desk.changeWorker(w.id, name, w.active));
    }
  }

  protected toggle(w: Worker): void {
    void this.change(() => this.desk.changeWorker(w.id, w.name, !w.active));
  }

  private async change(call: () => Promise<unknown>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await call();
      await this.load();
    } catch (e) {
      this.error.set((e as Partial<ApiProblem> | null)?.detail ?? 'That could not be saved. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
