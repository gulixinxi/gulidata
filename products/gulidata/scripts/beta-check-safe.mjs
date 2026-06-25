import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const { loadESLint } = require("eslint");
const { run } = require("node:test");

const cwd = process.cwd();
const packageJsonPath = path.join(cwd, "package.json");
const tsconfigPath = path.join(cwd, "tsconfig.json");

const requiredPages = [
  "app/page.tsx",
  "app/scan/page.tsx",
  "app/organize/page.tsx",
  "app/assets/page.tsx",
  "app/assets/ocr/page.tsx",
  "app/assets/duplicates/page.tsx",
  "app/search/page.tsx",
  "app/auto-archive/page.tsx",
  "app/settings/page.tsx",
  "app/sync/page.tsx",
];

const requiredComponents = [
  "components/layout/sidebar.tsx",
  "components/onboarding/OnboardingWizard.tsx",
  "components/organize/real-organize-mvp.tsx",
];

const requiredScripts = {
  "beta-check:safe": "node scripts/beta-check-safe.mjs",
  "beta-check:manual-build": "node scripts/manual-build-check.mjs",
};

const navigationExpectations = new Map([
  ["/", "overview"],
  ["/organize", "organize"],
  ["/organize?tab=workbench", "organize"],
  ["/scan", "organize"],
  ["/assets", "library"],
  ["/assets/ocr", "library"],
  ["/search", "ai-search"],
  ["/auto-archive", "rules"],
  ["/settings", "settings"],
]);

function printSection(title) {
  console.log(`\n== ${title} ==`);
}

function fail(message, details) {
  const error = new Error(message);
  if (details) {
    error.details = details;
  }
  throw error;
}

function createFormatHost() {
  return {
    getCanonicalFileName: (fileName) => fileName,
    getCurrentDirectory: () => cwd,
    getNewLine: () => "\n",
  };
}

function formatDiagnostics(diagnostics) {
  return ts.formatDiagnosticsWithColorAndContext(diagnostics, createFormatHost());
}

async function ensureFileExists(relativePath) {
  const absolutePath = path.join(cwd, relativePath);
  try {
    await access(absolutePath);
  } catch {
    fail(`缺少关键文件：${relativePath}`);
  }
}

async function checkNodeVersion() {
  printSection("Node 版本检查");
  const major = Number(process.versions.node.split(".")[0] || "0");
  console.log(`当前 Node 版本：${process.version}`);

  if (!Number.isFinite(major) || major < 22) {
    fail(`当前 Node 版本过低：${process.version}。beta-check-safe 需要 Node 22+。`);
  }
}

async function loadPackageJson() {
  const raw = await readFile(packageJsonPath, "utf8");
  try {
    return JSON.parse(raw);
  } catch (error) {
    fail(`package.json 解析失败：${error.message}`);
  }
}

async function checkPackageJson() {
  printSection("package.json 检查");
  const packageJson = await loadPackageJson();

  if (!packageJson.name) {
    fail("package.json 缺少 name 字段。");
  }

  for (const [scriptName, expectedCommand] of Object.entries(requiredScripts)) {
    if (packageJson.scripts?.[scriptName] !== expectedCommand) {
      fail(`package.json 中 ${scriptName} 未按预期配置。期望：${expectedCommand}`);
    }
  }

  console.log(`项目：${packageJson.name}@${packageJson.version ?? "0.0.0"}`);
  console.log("通过：beta-check 安全脚本命令已配置。");
}

async function checkTsconfig() {
  printSection("tsconfig 检查");
  const raw = await readFile(tsconfigPath, "utf8");
  let config;

  try {
    config = JSON.parse(raw);
  } catch (error) {
    fail(`tsconfig.json 解析失败：${error.message}`);
  }

  const compilerOptions = config.compilerOptions ?? {};
  if (compilerOptions.baseUrl !== ".") {
    fail("tsconfig.json 缺少预期的 baseUrl=\".\" 配置。");
  }

  if (!compilerOptions.paths?.["@/*"]) {
    fail("tsconfig.json 缺少 @/* 路径别名。");
  }

  console.log("通过：tsconfig 核心路径配置存在。");
}

async function checkRequiredFiles() {
  printSection("关键文件检查");

  for (const file of [...requiredPages, ...requiredComponents]) {
    await ensureFileExists(file);
  }

  console.log(`通过：页面 ${requiredPages.length} 个，组件 ${requiredComponents.length} 个。`);
}

async function runTypeScriptCheck() {
  printSection("TypeScript 程序化检查");
  const configPath = ts.findConfigFile(cwd, ts.sys.fileExists, "tsconfig.json");
  if (!configPath) {
    fail("未找到 tsconfig.json。");
  }

  const readResult = ts.readConfigFile(configPath, ts.sys.readFile);
  if (readResult.error) {
    fail("读取 tsconfig 失败。", formatDiagnostics([readResult.error]));
  }

  const parsed = ts.parseJsonConfigFileContent(
    readResult.config,
    ts.sys,
    cwd,
    { noEmit: true, incremental: false, tsBuildInfoFile: undefined },
    configPath,
  );

  if (parsed.errors.length > 0) {
    fail("tsconfig 解析后仍有错误。", formatDiagnostics(parsed.errors));
  }

  const options = { ...parsed.options, noEmit: true, incremental: false };
  delete options.tsBuildInfoFile;

  const program = ts.createProgram({
    rootNames: parsed.fileNames,
    options,
    projectReferences: parsed.projectReferences,
  });

  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length > 0) {
    fail(`TypeScript 检查失败，共 ${diagnostics.length} 个诊断。`, formatDiagnostics(diagnostics));
  }

  console.log(`通过：已检查 ${parsed.fileNames.length} 个 TypeScript 文件。`);
}

async function runESLintCheck() {
  printSection("ESLint 程序化检查");
  const ESLint = await loadESLint({ useFlatConfig: false });
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: ".eslintrc.json",
  });

  const results = await eslint.lintFiles(["app", "components", "lib", "tests"]);
  const summary = results.reduce(
    (accumulator, result) => {
      accumulator.errors += result.errorCount + result.fatalErrorCount;
      accumulator.warnings += result.warningCount;
      return accumulator;
    },
    { errors: 0, warnings: 0 },
  );

  if (summary.errors > 0 || summary.warnings > 0) {
    const formatter = await eslint.loadFormatter("stylish");
    const report = formatter.format(results);
    fail(
      `ESLint 检查失败：${summary.errors} 个错误，${summary.warnings} 个警告。`,
      report || "未生成详细 ESLint 输出。",
    );
  }

  console.log("通过：app/components/lib/tests 范围内没有 lint 问题。");
}

async function runNodeTests() {
  printSection("node:test 同进程检查");
  const testsDir = path.join(cwd, "tests");
  const testFiles = (await readdir(testsDir))
    .filter((entry) => entry.endsWith(".test.mjs"))
    .sort()
    .map((entry) => path.join(testsDir, entry));

  if (testFiles.length === 0) {
    fail("tests 目录下未找到 .test.mjs 文件。");
  }

  let pass = 0;
  let failCount = 0;
  let warningNoted = false;
  const originalEmitWarning = process.emitWarning.bind(process);

  process.emitWarning = (warning, ...args) => {
    warningNoted = true;
    return originalEmitWarning(warning, ...args);
  };

  try {
    const stream = run({
      files: testFiles,
      isolation: "none",
      concurrency: 1,
    });

    for await (const event of stream) {
      if (event.type === "test:pass") {
        pass += 1;
      }
      if (event.type === "test:fail") {
        failCount += 1;
      }
    }
  } catch (error) {
    fail(
      `node:test 同进程运行失败。请确认没有把测试恢复成默认隔离模式。原始错误：${error.message}`,
    );
  } finally {
    process.emitWarning = originalEmitWarning;
  }

  if (failCount > 0) {
    fail(`node:test 失败：${failCount} 个用例未通过。`);
  }

  console.log(`通过：${testFiles.length} 个测试文件，${pass} 个测试通过。`);
  if (warningNoted) {
    console.log("提示：测试运行中出现 Node 警告，但没有触发失败。");
  }
}

async function checkNavigationMapping() {
  printSection("静态路由 / activeKey 映射检查");
  const navigationModule = require(path.join(cwd, "lib/config/navigation.ts"));
  const { appNavigation, getActiveMenuKey } = navigationModule;
  const mismatches = [];

  for (const [route, expectedKey] of navigationExpectations.entries()) {
    const actualKey = getActiveMenuKey(route);
    if (actualKey !== expectedKey) {
      mismatches.push(`${route}: 期望 ${expectedKey}，实际 ${actualKey}`);
    }
  }

  if (mismatches.length > 0) {
    fail(`发现 ${mismatches.length} 个导航映射问题。`, mismatches.join("\n"));
  }

  console.log(`通过：${appNavigation.length} 个导航分组，映射全部正确。`);
}

async function checkOnboardingStateCoverage() {
  printSection("onboardingState 状态机检查");
  await ensureFileExists("tests/onboarding-state.test.mjs");
  console.log("通过：onboardingState 状态机由 tests/onboarding-state.test.mjs 覆盖，并已纳入同进程 node:test。");
}

function printManualBuildHint() {
  printSection("Build 检查方式");
  console.log("beta-check-safe 不会在脚本里执行 build。");
  console.log("请在普通 PowerShell 中手动执行：");
  console.log("cd D:\\guli\\projects\\gulidata\\products\\gulidata");
  console.log("npm run build");
  console.log("或");
  console.log("npx next build");
}

async function main() {
  console.log("== GuliData Beta Check Safe ==");
  console.log(`工作目录：${cwd}`);
  console.log("模式：同进程安全检查，不触发任何子进程。");

  await checkNodeVersion();
  await checkPackageJson();
  await checkTsconfig();
  await checkRequiredFiles();
  await runTypeScriptCheck();
  await runESLintCheck();
  await runNodeTests();
  await checkNavigationMapping();
  await checkOnboardingStateCoverage();
  printManualBuildHint();

  console.log("\n结论：beta-check-safe 全部通过。");
}

try {
  await main();
} catch (error) {
  console.error(`\nBeta 安全检查失败：${error.message}`);
  if (error.details) {
    console.error(error.details);
  }
  console.error("说明：当前脚本不会尝试拉起子进程；如果仍有 EPERM，原因会直接输出而不是卡死。");
  process.exit(1);
}
