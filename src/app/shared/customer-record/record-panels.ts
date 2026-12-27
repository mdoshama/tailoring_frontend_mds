import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogueService } from '../../core/api/catalogue.service';
import { MeasurementSet } from '../../core/api/customer-record';
import { OrderContact } from '../../core/api/order.service';
import { MeasurementProfile, PROFILE_GARMENTS, guideFor, profileGroups, readiness } from '../../features/design/measure/measurement-profile';
import { fromCm } from '../../features/design/measure/measurements';

/**
 * A customer's measurements, one card for each garment: the figures they last gave, when, and with which order.
 * Shown to the customer in their account and to admins on the customer's record. Inches or centimetres at a press.
 */
@Component({
  selector: 'app-measurement-sets',
  imports: [RouterLink, DatePipe],
  template: `
    @if (sets().length) {
      <div class="ms__bar">
        <div class="ms__unit" role="group" aria-label="Unit">
          <button type="button" [class.is-on]="unit() === 'in'" [attr.aria-pressed]="unit() === 'in'" (click)="chosen.set('in')">Inches</button>
          <button type="button" [class.is-on]="unit() === 'cm'" [attr.aria-pressed]="unit() === 'cm'" (click)="chosen.set('cm')">Centimetres</button>
        </div>
      </div>
      <div class="ms">
        @for (s of sets(); track s.garment) {
          <section class="ms__card">
            <header>
              <h3>{{ s.garmentTitle }}</h3>
              <p>Given {{ s.givenAt | date: 'd MMM y' }} with <a [routerLink]="[orderBase(), s.orderId]">{{ s.orderNumber }}</a></p>
            </header>
            <dl>
              @for (m of s.measurements; track m.code) { <div><dt>{{ m.name }}</dt><dd>{{ length(m.valueCm) }}</dd></div> }
            </dl>
            @if (s.height || s.weight) {
              <p class="ms__body">@if (s.height) { Height {{ s.height }} }@if (s.height && s.weight) { · }@if (s.weight) { Weight {{ s.weight }} }</p>
            }
          </section>
        }
      </div>
    } @else {
      <p class="ms__none"><ng-content /></p>
    }
  `,
  styles: `
    :host { display: block; }
    .ms__bar { display: flex; justify-content: flex-end; margin-bottom: 12px; }
    .ms__unit { display: inline-flex; gap: 2px; padding: 3px; border-radius: 12px; background: #e9e9ed; }
    .ms__unit button { min-height: 32px; padding: 0 14px; border: 0; border-radius: 9px; background: none; color: #1d1d1f; font: inherit; font-size: 13px; cursor: pointer; }
    .ms__unit button.is-on { background: #fff; font-weight: 600; box-shadow: 0 1px 3px rgb(0 0 0 / 12%); }
    .ms__unit button:focus-visible { outline: 2px solid #0071e3; outline-offset: 1px; }
    .ms { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
    .ms__card { padding: 20px; border-radius: 16px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 6%); }
    h3 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
    header p { margin: 3px 0 12px; font-size: 12.5px; color: #6e6e73; }
    header a { color: inherit; text-decoration: underline; text-decoration-color: #c7c7cc; text-underline-offset: 3px; }
    dl { margin: 0; font-size: 14px; }
    dl div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-top: 1px solid #f0f0f3; }
    dt { color: #6e6e73; }
    dd { margin: 0; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .ms__body { margin: 12px 0 0; padding-top: 12px; border-top: 1px solid #f0f0f3; font-size: 13px; color: #6e6e73; }
    .ms__none { margin: 0; font-size: 15px; line-height: 1.5; color: #6e6e73; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeasurementSets {
  readonly sets = input.required<readonly MeasurementSet[]>();
  /** Where an order opens: "/account/orders" for the customer, "/admin/orders" for staff. */
  readonly orderBase = input('/account/orders');

  protected readonly chosen = signal<'in' | 'cm' | null>(null);
  /** The unit the customer measured in, until someone asks for the other. */
  protected readonly unit = computed(() => this.chosen() ?? (this.sets()[0]?.unit === 'CM' ? 'cm' : 'in'));

  protected length(cm: number): string {
    return `${fromCm(cm, this.unit())} ${this.unit()}`;
  }
}

/** Where a customer's orders were delivered, newest first. */
@Component({
  selector: 'app-address-list',
  template: `
    @if (addresses().length) {
      <ul class="ad">
        @for (a of addresses(); track $index) {
          <li>
            @if ($index === 0) { <small>Last used</small> }
            <b>{{ a.name }}</b>
            <span>{{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}</span>
            <span>{{ a.city }}, {{ a.region }} {{ a.postalCode }}, {{ a.country }}</span>
            @if (a.phone) { <span class="ad__phone">{{ a.phone }}</span> }
          </li>
        }
      </ul>
    } @else {
      <p class="ad__none"><ng-content /></p>
    }
  `,
  styles: `
    :host { display: block; }
    .ad { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; margin: 0; padding: 0; list-style: none; }
    li { display: grid; gap: 2px; align-content: start; padding: 20px; border-radius: 16px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 6%); font-size: 14.5px; line-height: 1.45; }
    small { margin-bottom: 6px; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #a88a5a; }
    b { font-weight: 600; }
    span { color: #48484a; overflow-wrap: anywhere; }
    .ad__phone { margin-top: 6px; color: #6e6e73; font-variant-numeric: tabular-nums; }
    .ad__none { margin: 0; font-size: 15px; line-height: 1.5; color: #6e6e73; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddressList {
  readonly addresses = input.required<readonly OrderContact[]>();
}

/**
 * A customer's measurement profile, to read: what it covers, height and weight, and every measurement in its part.
 * For admins, on the customer's record. A measurement not given yet is shown as a dash, so gaps are plain to see.
 */
@Component({
  selector: 'app-measurement-profile-view',
  imports: [DatePipe],
  template: `
    @if (filled()) {
      <div class="pv__bar">
        <p>{{ profile()?.updatedAt ? 'Last changed ' + (profile()?.updatedAt | date: 'd MMM y') : '' }}</p>
        <div class="pv__unit" role="group" aria-label="Unit">
          <button type="button" [class.is-on]="unit() === 'in'" [attr.aria-pressed]="unit() === 'in'" (click)="chosen.set('in')">Inches</button>
          <button type="button" [class.is-on]="unit() === 'cm'" [attr.aria-pressed]="unit() === 'cm'" (click)="chosen.set('cm')">Centimetres</button>
        </div>
      </div>
      <ul class="pv__ready">
        @for (g of covers(); track g.label) { <li [class.is-ready]="g.ready"><b>{{ g.label }}</b><span>{{ g.ready ? 'Ready' : g.have + ' of ' + g.need }}</span></li> }
      </ul>
      <div class="pv">
        <section class="pv__card">
          <h3>Height and weight</h3>
          <dl>
            <div><dt>Height</dt><dd>{{ height() }}</dd></div>
            <div><dt>Weight</dt><dd>{{ weight() }}</dd></div>
          </dl>
        </section>
        @for (group of groups(); track group.id) {
          <section class="pv__card">
            <h3>{{ group.title }}</h3>
            <dl>
              @for (d of group.defs; track d.code) { <div><dt>{{ d.name }}</dt><dd [class.is-none]="value(d.code) === null">{{ length(d.code) }}</dd></div> }
            </dl>
          </section>
        }
      </div>
    } @else {
      <p class="pv__none"><ng-content /></p>
    }
  `,
  styles: `
    :host { display: block; }
    .pv__bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
    .pv__bar p { margin: 0; font-size: 13px; color: #6e6e73; }
    .pv__unit { display: inline-flex; gap: 2px; padding: 3px; border-radius: 12px; background: #e9e9ed; }
    .pv__unit button { min-height: 32px; padding: 0 14px; border: 0; border-radius: 9px; background: none; color: #1d1d1f; font: inherit; font-size: 13px; cursor: pointer; }
    .pv__unit button.is-on { background: #fff; font-weight: 600; box-shadow: 0 1px 3px rgb(0 0 0 / 12%); }
    .pv__ready { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 14px; padding: 0; list-style: none; }
    .pv__ready li { display: inline-flex; align-items: baseline; gap: 8px; padding: 6px 12px; border-radius: 999px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 8%); font-size: 13px; }
    .pv__ready b { font-weight: 600; }
    .pv__ready span { color: #6e6e73; font-variant-numeric: tabular-nums; }
    .pv__ready li.is-ready { background: #eef8f1; box-shadow: 0 0 0 1px #bfe3cb; }
    .pv__ready li.is-ready span { color: #1c6b36; font-weight: 600; }
    .pv { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
    .pv__card { padding: 20px; border-radius: 16px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 6%); }
    h3 { margin: 0 0 8px; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
    dl { margin: 0; font-size: 14px; }
    dl div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-top: 1px solid #f0f0f3; }
    dt { color: #6e6e73; }
    dd { margin: 0; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
    dd.is-none { color: #c7c7cc; font-weight: 400; }
    .pv__none { margin: 0; font-size: 15px; line-height: 1.5; color: #6e6e73; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeasurementProfileView {
  /** Null from a server that does not have profiles yet. */
  readonly profile = input.required<MeasurementProfile | null | undefined>();

  private readonly catalogue = inject(CatalogueService);
  protected readonly chosen = signal<'in' | 'cm' | null>(null);
  protected readonly unit = computed(() => this.chosen() ?? (this.profile()?.unit === 'CM' ? 'cm' : 'in'));
  protected readonly filled = computed(() => {
    const p = this.profile();
    return !!p && (p.values.length > 0 || p.heightCm !== null || p.weightKg !== null);
  });
  protected readonly groups = computed(() => profileGroups(this.catalogue.data()?.measurements));
  protected readonly covers = computed(() => PROFILE_GARMENTS.map((g) => ({
    label: g.label, ...readiness(guideFor(this.catalogue.data()?.measurements, g.garment), (code) => this.value(code) !== null),
  })));
  protected readonly height = computed(() => {
    const cm = this.profile()?.heightCm ?? null;
    if (cm === null) {
      return '—';
    }
    const inches = Math.round(cm / 2.54);
    return this.unit() === 'in' ? `${Math.floor(inches / 12)} ft ${inches % 12} in` : `${cm} cm`;
  });
  protected readonly weight = computed(() => {
    const kg = this.profile()?.weightKg ?? null;
    return kg === null ? '—' : this.unit() === 'in' ? `${Math.round(kg / 0.45359237)} lb` : `${kg} kg`;
  });

  constructor() {
    if (!this.catalogue.data()) {
      void this.catalogue.load();
    }
  }

  protected value(code: string): number | null {
    return this.profile()?.values.find((v) => v.code === code)?.valueCm ?? null;
  }

  protected length(code: string): string {
    const cm = this.value(code);
    return cm === null ? '—' : `${fromCm(cm, this.unit())} ${this.unit()}`;
  }
}
