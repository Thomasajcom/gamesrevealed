// @ts-check
import { defineConfig } from 'astro/config';

// Served from GitHub Pages as a project site under thomasaj.com.
// When the site moves to gamesrevealed.com, set `site` to that domain and remove `base`.
export default defineConfig({
  site: 'https://thomasaj.com',
  base: '/gamesrevealed',
  trailingSlash: 'always',
});
