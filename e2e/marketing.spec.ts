import { test, expect, type Page } from "@playwright/test";

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
}

// Vercel Analytics 404s locally (no /_vercel/insights); ignore benign noise.
function realErrors(errors: string[]): string[] {
  return errors.filter(
    (e) =>
      !e.includes("_vercel/insights") &&
      !e.includes("Failed to load resource") &&
      !e.includes("Download the React DevTools"),
  );
}

test("landing page communicates the value proposition @smoke", async ({
  page,
}) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Make a QR code or a short link/i }),
  ).toBeVisible();
  await expect(page.getByTestId("home-tool")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create QR code" })).toBeVisible();
  await expect(page.getByLabel("Your link")).toBeVisible();
  await expect(
    page.getByText(/Cancelling never stops your redirects/i),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Start free/i }).first(),
  ).toBeVisible();
  await page.waitForTimeout(500);
  expect(realErrors(errors)).toEqual([]);
});

test("landing renders FAQ structured data @smoke", async ({ page }) => {
  await page.goto("/");
  const jsonLd = await page
    .locator('main script[type="application/ld+json"]')
    .textContent();
  expect(jsonLd).toContain("FAQPage");
});

test("free generator produces a QR and downloads PNG @smoke", async ({
  page,
}) => {
  await page.goto("/qr-code-generator");
  await expect(
    page.getByRole("heading", { name: /Free permanent QR code generator/i }),
  ).toBeVisible();
  await page.getByLabel("Destination link").fill("https://example.com/menu");
  // preview should render an SVG QR
  await expect(
    page.locator("svg[role='img'][aria-label='QR code']").first(),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("scanstone-qr.png");
});

test("wifi generator encodes without sending password anywhere @smoke", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") requests.push(r.url());
  });
  await page.goto("/wifi-qr-code-generator");
  await page.getByLabel(/Network name/).fill("CafeGuest");
  await page.getByLabel("Password", { exact: true }).fill("supersecret");
  await expect(
    page.locator("svg[role='img'][aria-label='QR code']").first(),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("pricing page states the covenant @smoke", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "Pricing" })).toBeVisible();
  await expect(page.getByText(/never stops working/i).first()).toBeVisible();
  await expect(page.getByText("$9").first()).toBeVisible();
});

test("demo page shows live analytics @smoke", async ({ page }) => {
  await page.goto("/demo");
  const live = page.getByRole("heading", { name: /This is a real code/i });
  const resting = page.getByRole("heading", { name: /The live demo is resting/i });
  await expect(live.or(resting)).toBeVisible();
  if (await live.isVisible()) {
    await expect(page.getByText(/scans all-time/i)).toBeVisible();
  } else {
    await expect(page.getByText(/sample data/i).first()).toBeVisible();
  }
});

test("legal pages exist @smoke", async ({ page }) => {
  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy Policy" }),
  ).toBeVisible();
  await page.goto("/terms");
  await expect(
    page.getByRole("heading", { name: "Terms of Service" }),
  ).toBeVisible();
  await expect(page.getByText(/redirect covenant/i).first()).toBeVisible();
});

test("seo plumbing responds @smoke", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("qr-code-generator");
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("sitemap");
  const og = await request.get("/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
});

test("homepage tool sits above the fold on a phone-sized screen @smoke", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Make a QR code or a short link/i }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  const urlBox = await page.getByLabel("Your link").boundingBox();
  const buttonBox = await page
    .getByRole("button", { name: "Create QR code" })
    .boundingBox();
  expect(urlBox).toBeTruthy();
  expect(buttonBox).toBeTruthy();
  expect((urlBox?.y ?? 0) + (urlBox?.height ?? 0)).toBeLessThanOrEqual(844);
  expect((buttonBox?.y ?? 0) + (buttonBox?.height ?? 0)).toBeLessThanOrEqual(
    844,
  );
});

test("landing is usable on mobile @mobile @smoke", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Make a QR code or a short link/i }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("missing viewport");
  const urlBox = await page.getByLabel("Your link").boundingBox();
  const buttonBox = await page
    .getByRole("button", { name: "Create QR code" })
    .boundingBox();
  expect(urlBox).toBeTruthy();
  expect(buttonBox).toBeTruthy();
  expect((urlBox?.y ?? 0) + (urlBox?.height ?? 0)).toBeLessThanOrEqual(
    viewport.height,
  );
  expect((buttonBox?.y ?? 0) + (buttonBox?.height ?? 0)).toBeLessThanOrEqual(
    viewport.height,
  );
  await page.waitForTimeout(300);
  expect(realErrors(errors)).toEqual([]);
});

test("free tool is usable on mobile @mobile", async ({ page }) => {
  await page.goto("/qr-code-generator");
  await page.getByLabel("Destination link").fill("https://example.com");
  await expect(
    page.locator("svg[role='img'][aria-label='QR code']").first(),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("reduced motion falls back gracefully", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Make a QR code or a short link/i }),
  ).toBeVisible();
  await expect(page.getByTestId("home-tool")).toBeVisible();
  await context.close();
});

test("keyboard navigation reaches primary CTA", async ({ page }) => {
  await page.goto("/");
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return {
        text: el?.textContent ?? "",
        id: el?.id ?? "",
        name: el?.getAttribute("aria-label") ?? "",
      };
    });
    if (
      focused.id === "home-tool-url" ||
      /Create QR code/.test(focused.text) ||
      /QR code/.test(focused.text)
    ) {
      return;
    }
  }
  throw new Error("Homepage tool not reachable by keyboard");
});

test("homepage tool makes a static QR without an account @mobile @smoke", async ({
  page,
}) => {
  await page.goto("/");
  const tool = page.getByTestId("home-tool");
  await tool.getByLabel("Your link").fill("https://example.com/menu");
  await tool.getByRole("button", { name: "Create QR code" }).click();
  await expect(
    tool.locator("svg[role='img'][aria-label='QR code']").first(),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await tool.getByRole("button", { name: "Download PNG" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("scanstone-qr.png");
  await expect(
    tool.getByText(/holds your link itself, with nothing in between/i),
  ).toBeVisible();
  await expect(
    tool.getByRole("link", { name: /Create a free account/i }),
  ).toHaveAttribute("href", "/signup");
});

test("homepage short link tab shows a notice modal before creating a guest link @smoke", async ({
  page,
}) => {
  await page.goto("/#short-link");
  const tool = page.getByTestId("home-tool");
  await expect(tool.getByRole("tab", { name: "Short link" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await tool
    .getByLabel("Your link")
    .fill("https://example.com/summer-menu");
  await tool.getByRole("button", { name: "Create short link" }).click();
  const dialog = page.getByRole("dialog", { name: "Keep this link safe" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText(/without an account it's hard for us to keep our promise/i),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Create a free account" }),
  ).toHaveAttribute("href", /\/signup/);
  const continueBtn = dialog.getByRole("button", {
    name: "Continue without an account",
  });
  await expect(continueBtn).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await tool.getByRole("button", { name: "Create short link" }).click();
  await expect(dialog).toBeVisible();
  await expect(continueBtn).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await expect(continueBtn).toBeEnabled();
});

test("restaurant page is discoverable and offers a working free tool @mobile @smoke", async ({
  page,
  request,
}) => {
  await page.goto("/restaurant-menu-qr-code");
  await expect(page).toHaveTitle(/Restaurant Menu QR Code/);
  await expect(page.locator("h1")).toHaveText(
    "Change the menu.Keep the QR code.",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/restaurant-menu-qr-code$/,
  );
  const data = JSON.parse(
    await page.locator('main script[type="application/ld+json"]').innerText(),
  );
  const faq = data.find(
    (item: Record<string, unknown>) => item["@type"] === "FAQPage",
  );
  for (const question of faq.mainEntity) {
    await expect(page.getByText(question.name, { exact: true })).toBeVisible();
    await expect(
      page.getByText(question.acceptedAnswer.text, { exact: true }),
    ).toBeVisible();
  }
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/restaurant-menu-qr-code",
  );
  expect(await (await request.get("/llms.txt")).text()).toContain(
    "/restaurant-menu-qr-code",
  );
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(1);
  await page
    .getByRole("link", { name: "Use a static code", exact: true })
    .click();
  await page.getByLabel("Destination link").fill("https://example.com/menu");
  await expect(
    page.getByRole("button", { name: "PNG", exact: true }),
  ).toBeEnabled();
});

test("phone header menu reaches pricing @mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("link", { name: "Pricing" }).first().click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("a missing code explains itself instead of a bare homepage @smoke", async ({
  page,
}) => {
  await page.goto("/?missing-code=1");
  await expect(page.getByTestId("missing-code-notice")).toContainText(
    "isn't active",
  );
  await page.goto("/");
  await expect(page.getByTestId("missing-code-notice")).toHaveCount(0);
});

test("a prefilled generator link fills the destination and shows a preview @smoke", async ({
  page,
}) => {
  await page.goto(
    "/qr-code-generator?url=" + encodeURIComponent("https://example.com/menu"),
  );
  await expect(page.getByLabel("Destination link")).toHaveValue(
    "https://example.com/menu",
  );
  await expect(
    page.locator("svg[role='img'][aria-label='QR code']").first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "PNG", exact: true }),
  ).toBeEnabled();
});

test("an unsafe prefilled url is ignored @smoke", async ({ page }) => {
  await page.goto("/qr-code-generator?url=javascript:alert(1)");
  await expect(page.getByLabel("Destination link")).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "PNG", exact: true }),
  ).toBeDisabled();
});

test("a prefilled short-link URL fills the form and does not create a guest link @smoke", async ({
  page,
}) => {
  await page.goto(
    "/?url=" + encodeURIComponent("https://example.com/menu") + "#short-link",
  );
  const tool = page.getByTestId("home-tool");
  await expect(tool.getByRole("tab", { name: "Short link" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(tool.getByLabel("Your link")).toHaveValue(
    "https://example.com/menu",
  );
  await expect(
    page.getByRole("dialog", { name: "Keep this link safe" }),
  ).toHaveCount(0);
  await expect(page.getByTestId("guest-short-url")).toHaveCount(0);
  await tool.getByRole("button", { name: "Create short link" }).click();
  await expect(
    page.getByRole("dialog", { name: "Keep this link safe" }),
  ).toBeVisible();
});

test("the AI assistants page and guide are public @smoke", async ({
  page,
  request,
}) => {
  await page.goto("/ai");
  await expect(
    page.getByRole("heading", { name: "For AI assistants", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/qr-code-generator\?url=/)).toBeVisible();
  await expect(page.getByText(/#short-link/)).toBeVisible();
  await expect(page.getByText(/\/api\/mcp$/).first()).toBeVisible();
  await page.goto("/blog/qr-code-with-chatgpt-claude-or-grok");
  await expect(page.locator("h1")).toContainText(
    "How to make a QR code with ChatGPT, Claude or Grok",
  );
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/ai");
  expect(sitemap).toContain("/blog/qr-code-with-chatgpt-claude-or-grok");
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).toContain("For AI assistants");
  expect(llms).toContain("/qr-code-generator?url=");
});

test("URL shortener page opens on the Short link tab and is in the sitemap", async ({ page, request }) => {
  await page.goto("/url-shortener");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Shorten a link.");
  const tool = page.getByTestId("home-tool");
  await expect(tool.getByRole("tab", { name: "Short link" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("heading", { name: "Do scst.one links expire?" })).toBeVisible();
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/url-shortener");
  expect(await (await request.get("/llms.txt")).text()).toContain("/url-shortener");
});
