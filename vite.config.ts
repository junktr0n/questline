import { defineConfig } from 'vite';

// Relative base so the build works at any path (GitHub Pages serves it under /questline/).
export default defineConfig({ base: './' });
