import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** Thème PrimeNG aux couleurs du site : vert feuillage, angles droits. */
export const PRIME_PRESET = definePreset(Aura, {
  primitive: { borderRadius: { none: '0', xs: '0', sm: '0', md: '0', lg: '0', xl: '0' } },
  semantic: {
    primary: { 50: '#eef3e6', 100: '#d5dfbe', 200: '#b9c99a', 300: '#93ab72', 400: '#5f8152', 500: '#2f5230', 600: '#2f5230', 700: '#274528', 800: '#1f3720', 900: '#172a18', 950: '#0f1c10' },
  },
});
