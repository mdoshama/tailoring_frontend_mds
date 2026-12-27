import { bootstrapApplication } from '@angular/platform-browser';
import { AdminApp } from './app/admin-app';
import { adminAppConfig } from './app/admin-app.config';

// The staff app. It is built and deployed on its own (ng build admin), at its own address; the shop never ships it.
bootstrapApplication(AdminApp, adminAppConfig)
  .catch((err) => console.error(err));
