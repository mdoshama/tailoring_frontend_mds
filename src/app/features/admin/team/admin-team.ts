import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiProblem } from '../../../core/http/api';
import { AdminAuthService, STAFF_ROLE_LABEL, StaffRole } from '../admin-auth.service';
import { AdminDesk, StaffMember } from '../admin-desk.service';

const MIN_PASSWORD = 12;
const ROLES: readonly StaffRole[] = ['TAILOR', 'ADMIN'];
const ROLE_SAYS: Record<StaffRole, string> = {
  TAILOR: 'Follows every order, gives garments to workers and updates their progress. Sees no prices, payments or customer details, and cannot cancel orders, change stock or change the list of workers.',
  ADMIN: 'Everything: orders, stock, prices, the measurement guide and the team.',
};

/** The team: who can sign in to the staff area and what their role lets them do. Admins only. */
@Component({
  selector: 'app-admin-team',
  imports: [DatePipe],
  templateUrl: './admin-team.html',
  styleUrls: ['../admin-ui.scss', './admin-team.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminTeam {
  protected readonly auth = inject(AdminAuthService);
  private readonly desk = inject(AdminDesk);

  protected readonly roles = ROLES;
  protected readonly roleLabel = STAFF_ROLE_LABEL;
  protected readonly roleSays = ROLE_SAYS;
  protected readonly team = signal<StaffMember[] | null>(null);
  protected readonly adding = signal(false);
  protected readonly newRole = signal<StaffRole>('TAILOR');
  /** The member whose password is being reset, if any. */
  protected readonly resetting = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  constructor() {
    void this.load();
  }

  protected async add(event: Event, name: string, email: string, password: string): Promise<void> {
    event.preventDefault();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      this.error.set('Enter a name and a valid email address.');
      return;
    }
    if (password.length < MIN_PASSWORD) {
      this.error.set(`The first password needs at least ${MIN_PASSWORD} characters.`);
      return;
    }
    await this.run(async () => {
      await this.desk.addStaff({ displayName: name.trim(), email: email.trim(), role: this.newRole(), password });
      this.adding.set(false);
      this.notice.set(`${name.trim()} can now sign in. Give them their email and first password in person, and ask them to change it under My account.`);
    });
  }

  protected setRole(member: StaffMember, role: string): Promise<void> {
    return this.run(() => this.desk.updateStaff(member.id, { displayName: member.displayName, role: role as StaffRole, enabled: member.enabled }));
  }

  protected setEnabled(member: StaffMember, enabled: boolean): Promise<void> {
    return this.run(() => this.desk.updateStaff(member.id, { displayName: member.displayName, role: member.role, enabled }));
  }

  protected async reset(event: Event, member: StaffMember, password: string): Promise<void> {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) {
      this.error.set(`A password needs at least ${MIN_PASSWORD} characters.`);
      return;
    }
    await this.run(async () => {
      await this.desk.resetPassword(member.id, password);
      this.resetting.set(null);
      this.notice.set(`${member.displayName} has a new password. Give it to them in person.`);
    });
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
      await this.load();
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      this.error.set(p?.errors ? Object.values(p.errors)[0] : (p?.detail ?? 'That could not be saved. Please try again.'));
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.team.set(await this.desk.team());
    } catch {
      this.team.set([]);
      this.error.set('The team could not be loaded.');
    }
  }
}
