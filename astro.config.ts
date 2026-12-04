import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  markdown: { syntaxHighlight: false }, // code stays black and white, like everything else
  fonts: [{
    provider: fontProviders.fontsource(),
    name: 'Archivo',
    cssVariable: '--font-archivo',
    weights: ['100 900'],
    styles: ['normal'],
    subsets: ['latin'],
    fallbacks: ['Arial', 'sans-serif'],
  }],
});
