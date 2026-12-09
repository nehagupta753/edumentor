import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly dark = signal(localStorage.getItem('theme') === 'dark');

  constructor() {
    this.apply();
  }

  toggle() {
    this.dark.update(value => !value);
    localStorage.setItem('theme', this.apply());
  }

  private apply() {
    const theme = this.dark() ? 'dark' : 'light';
    document.documentElement.dataset['theme'] = theme;
    return theme;
  }
}
