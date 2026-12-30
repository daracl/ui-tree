import { defineConfig } from '@playwright/test';

const PORT = 4179;

// uitest 예제 페이지(소스를 바로 읽는다)를 개발 서버로 띄워 검사한다. 미리 빌드할 필요가 없다.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort --open false`,
    url: `http://127.0.0.1:${PORT}/uitest/basic.html`,
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: `http://127.0.0.1:${PORT}/uitest/`,
    viewport: { width: 1280, height: 900 },
    // 애니메이션을 기다리지 않는다. 애니메이션 테스트에서만 켠다.
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
});
