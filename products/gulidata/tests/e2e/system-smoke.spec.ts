import { expect, test, type Page } from "@playwright/test";
import { defaultSettingsBundle } from "@/lib/settings";

const ONBOARDING_KEY = "gulidata:onboarding-state:v2";
const ONBOARDING_OPEN_REQUEST_KEY = "gulidata:onboarding-open-request:v1";

const COMPLETED_ONBOARDING_STATE = {
  completed: true,
  currentStep: "completed",
  scenario: "temporary",
  aiMode: "none",
  selectedMode: "temporary",
  selectedModelMode: "none",
  selectedDirectory: "documents",
  sourceDirectories: [{ path: "D:/mock/Documents", type: "watch", label: "文档" }],
  archiveMode: "library",
  libraryPath: "D:/mock/GuliDataLibrary",
  classificationScheme: "office",
  selectedClassification: "office",
  safetyMode: {
    previewBeforeMove: true,
    neverDeleteOriginal: true,
    rollbackEnabled: true,
    requireHumanConfirm: true,
  },
  hasScanResult: true,
  hasConfirmedPlan: true,
  hasArchiveIndex: true,
};

const INCOMPLETE_ONBOARDING_STATE = {
  completed: false,
  currentStep: "choose_mode",
  scenario: "temporary",
  aiMode: "cloud",
};

const PARTIAL_ONBOARDING_STATE = {
  completed: false,
  currentStep: 3,
  scenario: "temporary",
  aiMode: "cloud",
  cloudProvider: "deepseek",
  selectedMode: "temporary",
};

const CONFIRM_ONBOARDING_STATE = {
  completed: false,
  currentStep: "confirm_organize",
  scenario: "temporary",
  aiMode: "none",
  selectedMode: "temporary",
  selectedModelMode: "none",
  selectedDirectory: "documents",
  sourceDirectories: [{ path: "D:/mock/Documents", type: "temporary", label: "文档" }],
  archiveMode: "library",
  libraryPath: "D:/mock/GuliDataLibrary",
  classificationScheme: "office",
  selectedClassification: "office",
  safetyMode: {
    previewBeforeMove: true,
    neverDeleteOriginal: true,
    rollbackEnabled: true,
    requireHumanConfirm: true,
  },
  hasScanResult: true,
  hasConfirmedPlan: false,
  hasArchiveIndex: false,
};

const NAV_ITEMS = [
  { label: "概览", href: "/" },
  { label: "整理工作台", href: "/organize" },
  { label: "资料库", href: "/assets" },
  { label: "AI 搜索", href: "/search" },
  { label: "自动规则", href: "/auto-archive" },
  { label: "系统设置", href: "/settings" },
];

async function seedOnboardingState(
  page: Page,
  state:
    | typeof COMPLETED_ONBOARDING_STATE
    | typeof INCOMPLETE_ONBOARDING_STATE
    | typeof PARTIAL_ONBOARDING_STATE
    | typeof CONFIRM_ONBOARDING_STATE,
) {
  let servedOnboardingState = state;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (!url.includes("/api/v1/settings/preferences")) {
      await route.continue();
      return;
    }
    if (request.method() !== "GET" && request.method() !== "PATCH") {
      await route.continue();
      return;
    }

    const patchPayload =
      request.method() === "PATCH"
        ? (() => {
            try {
              return request.postDataJSON() as Record<string, unknown>;
            } catch {
              return {};
            }
          })()
        : {};
    if (patchPayload.onboarding_state) {
      servedOnboardingState = patchPayload.onboarding_state as typeof servedOnboardingState;
    }
    const scanPaths = servedOnboardingState.completed ? ["D:/mock/Documents"] : [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      json: {
        success: true,
        data: {
          ...defaultSettingsBundle,
          scan_paths: scanPaths,
          workspace_settings: {
            ...defaultSettingsBundle.workspace_settings,
            scan_paths: scanPaths,
          },
          onboarding_state: servedOnboardingState,
          ...patchPayload,
        },
      },
    });
  });
  await page.addInitScript(
    ({ key, value, requestKey }) => {
      window.localStorage.setItem(key, value);
      window.localStorage.removeItem(requestKey);
    },
    { key: ONBOARDING_KEY, value: JSON.stringify(state), requestKey: ONBOARDING_OPEN_REQUEST_KEY },
  );
}

async function openHome(page: Page, state = COMPLETED_ONBOARDING_STATE) {
  await seedOnboardingState(page, state);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ({ key, value, requestKey }) => {
      window.localStorage.setItem(key, value);
      window.localStorage.removeItem(requestKey);
    },
    { key: ONBOARDING_KEY, value: JSON.stringify(state), requestKey: ONBOARDING_OPEN_REQUEST_KEY },
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText("把资料放心整理成资料库")).toBeVisible();
  await expect(page.getByText("当前状态")).toBeVisible();
}

test("sidebar menus route to live pages without 404s", async ({ page }) => {
  await openHome(page);
  const sidebar = page.locator("aside");

  for (const item of NAV_ITEMS) {
    const link = sidebar.locator("a").filter({ hasText: item.label }).first();
    await expect(link).toBeVisible();
    await link.click();
    await page.waitForLoadState("domcontentloaded");
    await expect(page).toHaveURL(new RegExp(`${item.href === "/" ? "/$" : item.href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("This page could not be found")).toHaveCount(0);
  }
});

test("sidebar highlights library and organize based on the current pathname", async ({ page }) => {
  await openHome(page);
  const sidebar = page.locator("aside");

  await page.goto("/assets", { waitUntil: "domcontentloaded" });
  const assetsLink = sidebar.locator("a").filter({ hasText: "资料库" }).first();
  await expect(assetsLink).toHaveAttribute("aria-current", "page");

  await page.goto("/organize?tab=workbench", { waitUntil: "domcontentloaded" });
  const organizeLink = sidebar.locator("a").filter({ hasText: "整理工作台" }).first();
  await expect(organizeLink).toHaveAttribute("aria-current", "page");
});

test("home dashboard keeps onboarding flow hidden for completed users", async ({ page }) => {
  await openHome(page);
  await expect(page.getByText("首次引导六步流程")).toHaveCount(0);
  await expect(page.getByText("资料整理工作台")).toBeVisible();
  await expect(page.getByRole("button", { name: "重新打开首次引导" })).toBeVisible();
});

test("home can still open the onboarding wizard for new users", async ({ page }) => {
  await seedOnboardingState(page, INCOMPLETE_ONBOARDING_STATE);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("dialog", { name: "整理向导" })).toBeVisible();
  await expect(page.getByText("选择整理场景")).toBeVisible();
});

test("half-configured users continue from their saved onboarding step", async ({ page }) => {
  await seedOnboardingState(page, PARTIAL_ONBOARDING_STATE);
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "当前步骤" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "整理向导" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "选择资料目录", level: 3 })).toBeVisible();
});

test("onboarding confirm step shows progress and completion before entering the library", async ({ page }) => {
  await seedOnboardingState(page, CONFIRM_ONBOARDING_STATE);
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("dialog", { name: "整理向导" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "确认整理方案，开始归档入库", level: 4 })).toBeVisible();
  await expect(page.getByRole("button", { name: "开始归档入库", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "开始归档入库", exact: true }).click();
  await expect(page.getByRole("heading", { name: "正在归档入库，请稍候" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "整理完成，资料已进入资料库" })).toBeVisible({ timeout: 12000 });

  await page.getByRole("button", { name: "进入资料库" }).click();
  await expect(page).toHaveURL(/\/assets(?:\/.*)?$/);
  const sidebar = page.locator("aside");
  const assetsLink = sidebar.locator("a").filter({ hasText: "资料库" }).first();
  await expect(assetsLink).toHaveAttribute("aria-current", "page");
});

test("settings page exposes the five modules and onboarding test actions", async ({ page }) => {
  await openHome(page);
  await page.goto("/settings", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "系统设置" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "工作空间" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI 设置" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "目录与扫描" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "外观与搜索" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "关于与支持" })).toBeVisible();
  await expect(page.getByRole("button", { name: "重新打开首次使用引导" })).toBeVisible();
  await expect(page.getByRole("button", { name: "重置引导状态，仅用于测试" })).toBeVisible();
});

test("settings onboarding actions reopen without reset and reset only for testing", async ({ page }) => {
  await openHome(page);
  await page.goto("/settings", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "重新打开首次使用引导" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("dialog", { name: "整理向导" })).toBeVisible();
  const reopenedStateCompleted = await page.evaluate(
    (key) => JSON.parse(window.localStorage.getItem(key) || "{}").completed,
    ONBOARDING_KEY,
  );
  expect(reopenedStateCompleted).toBe(true);

  await page.goto("/settings", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "重置引导状态，仅用于测试" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("dialog", { name: "整理向导" })).toBeVisible();
  const resetState = await page.evaluate(
    (key) => {
      const state = JSON.parse(window.localStorage.getItem(key) || "{}");
      return { completed: state.completed, currentStep: state.currentStep };
    },
    ONBOARDING_KEY,
  );
  expect(resetState).toEqual({ completed: false, currentStep: "choose_mode" });
});

test("organize workbench shows the five-step task progress and not the onboarding flow", async ({ page }) => {
  await openHome(page);
  await page.goto("/organize?tab=workbench", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "当前整理任务" })).toBeVisible();
  await expect(page.getByText("选择目录").first()).toBeVisible();
  await expect(page.getByText("扫描").first()).toBeVisible();
  await expect(page.getByText("看建议").first()).toBeVisible();
  await expect(page.getByText("确认").first()).toBeVisible();
  await expect(page.getByText("完成").first()).toBeVisible();
  await expect(page.getByText("首次引导六步流程")).toHaveCount(0);
});

test("assets search and auto-archive pages do not show the onboarding six-step flow", async ({ page }) => {
  await openHome(page);

  await page.goto("/assets", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "资料对象列表" })).toBeVisible();
  await expect(page.getByText("首次引导六步流程")).toHaveCount(0);

  await page.goto("/search", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "用自然语言直接找到需要的资料" })).toBeVisible();
  await expect(page.getByText("首次引导六步流程")).toHaveCount(0);

  await page.goto("/auto-archive", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "把已确认经验沉淀成规则" })).toBeVisible();
  await expect(page.getByText("首次引导六步流程")).toHaveCount(0);
});

test("AI model configuration exposes local, cloud and scenario controls", async ({ page }) => {
  await openHome(page);
  await page.goto("/ai/models", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "按本地、云端和场景管理模型" })).toBeVisible();
  await expect(page.getByRole("button", { name: "本地模型", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "云端模型", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "分场景默认模型" })).toBeVisible();
});

test("AI routing and local model pages expose the expected controls", async ({ page }) => {
  await openHome(page);
  await page.goto("/ai/routing", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "能力路由" })).toBeVisible();
  await expect(page.getByRole("button", { name: "新增规则" })).toBeVisible();
  await expect(page.getByText("优先本地模型", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("云端兜底", { exact: true }).first()).toBeVisible();

  await page.goto("/ai/local-models", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "本地模型", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "刷新检测" })).toBeVisible();
  await expect(page.getByRole("button", { name: "管理模型" })).toBeVisible();
});
