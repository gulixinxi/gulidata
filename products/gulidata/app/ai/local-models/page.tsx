"use client";

import { PageShell } from "@/components/system/page-shell";
import { TabLocalModels } from "@/components/settings/ai-center/tab-local-models";

export default function LocalModelsPage() {
  return (
    <PageShell>
      <TabLocalModels />
    </PageShell>
  );
}
