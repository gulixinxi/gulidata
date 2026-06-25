"use client";
import * as React from "react";
import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useModelRecommendation } from "@/lib/api/settings";
export type PrivacyMode = "local_first" | "cloud_first" | "strictly_local";

export type IndustryTemplate =
  | "entrepreneur"
  | "lawyer"
  | "accountant"
  | "sales"
  | "admin"
  | "operations";

export interface OrganizationConfig {
  industry: IndustryTemplate;
  privacy_mode: PrivacyMode;
  local_model: string;
  cloud_model: string;
  file_extensions: string[];
  keywords: string[];
}

export interface OrganizationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (config: OrganizationConfig) => void;
  initialConfig?: Partial<OrganizationConfig>;
}
const industryFileExtensions: Record<IndustryTemplate, string[]> = {
  entrepreneur: ["pdf", "docx", "xlsx", "pptx", "txt", "md"],
  lawyer: ["pdf", "docx", "txt", "rtf", "html"],
  accountant: ["xlsx", "csv", "pdf", "docx", "txt"],
  sales: ["pdf", "docx", "xlsx", "pptx", "txt", "csv"],
  admin: ["pdf", "docx", "xlsx", "pptx", "txt", "jpg", "png"],
  operations: ["pdf", "docx", "xlsx", "pptx", "txt", "csv", "md"],
};

const industryLabels: Record<IndustryTemplate, string> = {
  entrepreneur: "老板/创业者",
  lawyer: "律师/法务",
  accountant: "财务/会计",
  sales: "销售/商务",
  admin: "行政/人事",
  operations: "运营/策划",
};

const privacyModeLabels: Record<PrivacyMode, string> = {
  local_first: "本地优先",
  cloud_first: "云端优先",
  strictly_local: "完全本地",
};
interface SelectOptionProps {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
}

const SelectOption: React.FC<SelectOptionProps> = ({
  value,
  options,
  onChange,
  placeholder = "请选择",
}) => {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
};
export const OrganizationDialog: React.FC<OrganizationDialogProps> = ({
  open,
  onOpenChange,
  onConfirm,
  initialConfig,
}) => {
  const [industry, setIndustry] = useState<IndustryTemplate>(
    initialConfig?.industry || "entrepreneur"
  );
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>(
    initialConfig?.privacy_mode || "local_first"
  );
  const [localModel, setLocalModel] = useState(initialConfig?.local_model || "");
  const [cloudModel, setCloudModel] = useState(initialConfig?.cloud_model || "");
  const [extensions, setExtensions] = useState<string[]>(
    initialConfig?.file_extensions || industryFileExtensions.entrepreneur
  );
  const [keywordInput, setKeywordInput] = useState(
    initialConfig?.keywords?.join(", ") || ""
  );

  const { data: modelRec } = useModelRecommendation(industry, privacyMode);
  useEffect(() => {
    if (modelRec) {
      if (modelRec.primary_local && !localModel) {
        setLocalModel(modelRec.primary_local);
      }
      if (modelRec.primary_cloud && !cloudModel) {
        setCloudModel(modelRec.primary_cloud);
      }
    }
  }, [modelRec, localModel, cloudModel]);

  useEffect(() => {
    if (!initialConfig?.file_extensions) {
      setExtensions(industryFileExtensions[industry]);
    }
  }, [industry, initialConfig?.file_extensions]);

  const handleConfirm = () => {
    const keywords = keywordInput
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    onConfirm({
      industry,
      privacy_mode: privacyMode,
      local_model: localModel,
      cloud_model: cloudModel,
      file_extensions: extensions,
      keywords,
    });
    onOpenChange(false);
  };

  const handleRemoveExtension = (index: number) => {
    setExtensions(extensions.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>整改需求</DialogTitle>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="space-y-3">
            <Label className="text-sm font-medium">行业模板</Label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(industryLabels) as IndustryTemplate[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIndustry(key)}
                  className={`px-3 py-2 text-sm rounded-md border transition-colors ${
                    industry === key
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-input bg-background hover:bg-accent"
                  }`}
                >
                  {industryLabels[key]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium">隐私模式</Label>
            <div className="flex gap-2">
              {(Object.keys(privacyModeLabels) as PrivacyMode[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPrivacyMode(key)}
                  className={`flex-1 px-3 py-2 text-sm rounded-md border transition-colors ${
                    privacyMode === key
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-input bg-background hover:bg-accent"
                  }`}
                >
                  {privacyModeLabels[key]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">本地模型</Label>
              <SelectOption
                value={localModel}
                options={modelRec?.local_models || []}
                onChange={setLocalModel}
                placeholder="选择本地模型"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">云端模型</Label>
              <SelectOption
                value={cloudModel}
                options={modelRec?.cloud_models || []}
                onChange={setCloudModel}
                placeholder="选择云端模型"
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium">文件分类规则</Label>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {extensions.map((ext, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-1 bg-secondary px-2 py-1 rounded-md"
                  >
                    <span className="text-sm">.{ext}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExtension(index)}
                      className="text-muted-foreground hover:text-foreground ml-1"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="输入扩展名，按回车添加"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const value = (e.target as HTMLInputElement).value.trim();
                      if (value && !extensions.includes(value)) {
                        setExtensions([...extensions, value]);
                        (e.target as HTMLInputElement).value = "";
                      }
                    }
                  }}
                  className="flex-1"
                />
                <Button type="button" variant="outline" size="sm">
                  添加
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">关键词（逗号分隔）</Label>
            <Input
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="合同, 发票, 报告"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button onClick={handleConfirm}>确认</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export interface UseOrganizationDialogOptions {
  onConfirm?: (config: OrganizationConfig) => void;
  initialConfig?: Partial<OrganizationConfig>;
}

export interface UseOrganizationDialogReturn {
  open: boolean;
  setOpen: (open: boolean) => void;
  OrganizationDialog: React.FC<OrganizationDialogProps>;
}

export function useOrganizationDialog(
  options: UseOrganizationDialogOptions = {}
): UseOrganizationDialogReturn {
  const [open, setOpen] = useState(false);
  const { onConfirm, initialConfig } = options;

  const handleConfirm = React.useCallback(
    (config: OrganizationConfig) => {
      onConfirm?.(config);
    },
    [onConfirm]
  );

  const DialogComponent: React.FC<OrganizationDialogProps> = (props) => (
    <OrganizationDialog {...props} onConfirm={handleConfirm} initialConfig={initialConfig} />
  );

  return {
    open,
    setOpen,
    OrganizationDialog: DialogComponent,
  };
}

export { OrganizationDialog as default };
