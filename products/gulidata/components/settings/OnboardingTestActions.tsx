import { Button } from "@/components/ui/button";

export function OnboardingTestActions({
  onReopen,
  onReset,
}: {
  onReopen: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <Button variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={onReopen}>
        重新打开首次使用引导
      </Button>
      <Button variant="outline" size="sm" className="h-8 border-rose-200 px-2 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800" onClick={onReset}>
        重置引导状态，仅用于测试
      </Button>
    </div>
  );
}
