// Cấu hình Playwright cho bộ kiểm thử index.html.
// Mặc định dùng Chromium của Playwright (cài bằng: npx playwright install chromium).
// Có thể dùng Chrome sẵn có trên máy: CHROME_PATH=/usr/bin/google-chrome npm test
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  timeout: 60000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    locale: "vi-VN",
    acceptDownloads: true,
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] } : {}
  }
});
