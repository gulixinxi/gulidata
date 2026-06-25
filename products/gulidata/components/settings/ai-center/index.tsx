"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { PageHero, PageShell } from "@/components/system/page-shell";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { HeaderStatus } from "./header-status";
import { TabOverview } from "./tab-overview";
import { TabModelConfig } from "./tab-model-config";
import { TabCapabilityRouting } from "./tab-capability-routing";
import { TabLocalModels } from "./tab-local-models";
import { TabCategories } from "./tab-categories";
import { TabAdvanced } from "./tab-advanced";
import { useSettings, useUpdateSettings } from "@/lib/api/settings";
import type { AiProviderConfig, AiRoutingConfig } from "@/lib/settings";

export function AISettingsCenter() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const [activeTab, setActiveTab] = useState("overview");

  if (!settings) {
    return (
      <PageShell>
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-500">加载中...</div>
        </div>
      </PageShell>
    );
  }

  const aiRouting = settings.system_config.ai_routing;
  const aiProviders = settings.system_config.ai_providers || [];

  const handleUpdateProviders = async (providers: AiProviderConfig[]) => {
    await updateSettings.mutateAsync({
      system_config: {
        ...settings.system_config,
        ai_providers: providers,
      },
    });
  };

  const handleUpdateRouting = async (routing: Partial<AiRoutingConfig>) => {
    await updateSettings.mutateAsync({
      system_config: {
        ...settings.system_config,
        ai_routing: {
          ...aiRouting,
          ...routing,
        },
      },
    });
  };

  const handleDetect = () => {
    setActiveTab("local");
  };

  const handleApplyRecommendation = () => {
    setActiveTab("model-config");
  };

  return (
    <PageShell>
      <div className="flex flex-col gap-5">
        <PageHero
          eyebrow={<Settings2 className="h-4 w-4" />}
          title="AI 设置中心"
          description="统一管理 AI 模型配置、能力路由和隐私设置"
        />

        <HeaderStatus
          aiRouting={aiRouting}
          aiProviders={aiProviders}
          onDetect={handleDetect}
          onApplyRecommendation={handleApplyRecommendation}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full justify-start overflow-x-auto flex-nowrap">
            <TabsTrigger value="overview">概览</TabsTrigger>
            <TabsTrigger value="model-config">模型配置</TabsTrigger>
            <TabsTrigger value="capability">能力路由</TabsTrigger>
            <TabsTrigger value="local">本地模型</TabsTrigger>
            <TabsTrigger value="categories">分类方案</TabsTrigger>
            <TabsTrigger value="advanced">高级设置</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <TabOverview aiRouting={aiRouting} aiProviders={aiProviders} />
          </TabsContent>

          <TabsContent value="model-config">
            <TabModelConfig
              aiProviders={aiProviders}
              aiRouting={aiRouting}
              _onUpdateProviders={handleUpdateProviders}
            />
          </TabsContent>

          <TabsContent value="capability">
            <TabCapabilityRouting
              aiRouting={aiRouting}
              aiProviders={aiProviders}
            />
          </TabsContent>

          <TabsContent value="local">
            <TabLocalModels />
          </TabsContent>

          <TabsContent value="categories">
            <TabCategories />
          </TabsContent>

          <TabsContent value="advanced">
            <TabAdvanced
              aiRouting={aiRouting}
              onUpdateRouting={handleUpdateRouting}
            />
          </TabsContent>
        </Tabs>
      </div>
    </PageShell>
  );
}