"use client";

import { ModelWorkspace } from "@/components/settings/model-workspace";
import { PageShell } from "@/components/system/page-shell";

export default function ModelSettingsPage() {
  return (
    <PageShell>
      <ModelWorkspace mode="page" />
    </PageShell>
  );
}
