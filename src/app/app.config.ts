import { LocationStrategy } from '@angular/common';
import { type ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideClientHydration, withEventReplay, withIncrementalHydration } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { SITE_CONFIG } from '../config/site.config';
import { routes } from './app.routes';
import { Backend } from './core/backend/backend';
import { DemoBackend } from './core/backend/demo.backend';
import { HttpBackend } from './core/backend/http.backend';
import { MemoryLocationStrategy } from './core/i18n/memory-location';
import { PRIME_PRESET } from './core/prime-preset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideClientHydration(withEventReplay(), withIncrementalHydration()),
    providePrimeNG({ theme: { preset: PRIME_PRESET, options: { darkModeSelector: false } } }),
    { provide: Backend, useClass: SITE_CONFIG.demo ? DemoBackend : HttpBackend },
    // La version d'essai peut être servie depuis n'importe quelle adresse
    ...(SITE_CONFIG.demo && !isDevMode() ? [{ provide: LocationStrategy, useClass: MemoryLocationStrategy }] : []),
  ],
};
