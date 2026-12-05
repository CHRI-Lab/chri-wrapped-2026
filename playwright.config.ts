import { defineConfig } from '@playwright/test';

// Screenshots of every page in every state, at phone and projector sizes.
// Uses the research data selected by RESEARCH (default: the sample fixture until real data is reviewed).
const research = process.env.RESEARCH ?? 'sample';
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4180/', reducedMotion: 'reduce' },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true } },
    { name: 'projector', use: { viewport: { width: 1920, height: 1080 } } },
  ],
  webServer: {
    command: `RESEARCH=${research === 'real' ? '' : 'sample'} npx vite build --outDir dist-sample --emptyOutDir && npx vite preview --outDir dist-sample --port 4180 --strictPort`,
    url: 'http://localhost:4180/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
