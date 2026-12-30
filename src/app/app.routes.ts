import { Component } from '@angular/core';
import type { Routes } from '@angular/router';
import { HomePage } from './ui/pages/home.page';

@Component({ selector: 'app-lang-route', template: '' })
class LangRoute {}

/** Une seule page, deux adresses : « / » en français, « /en » en anglais. La page reste en place quand on change de langue. */
export const routes: Routes = [
  { path: '', component: HomePage, children: [{ path: '', pathMatch: 'full', component: LangRoute }, { path: 'en', component: LangRoute }] },
  { path: '**', redirectTo: '' },
];
