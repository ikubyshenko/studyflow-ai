"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "glisse";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import type { AppSection } from "@/components/mobile-tab-bar";
import type { ResearchView } from "@/components/app-shell";
import { useWorkspace } from "@/lib/use-workspace";

export function WorkspacePage({
  active,
  title,
  description,
  children,
  researchMode,
  researchView,
  onResearchViewChange,
}: {
  active: AppSection;
  title: string;
  description: string;
  children: (workspace: ReturnType<typeof useWorkspace>) => ReactNode;
  researchMode?: boolean;
  researchView?: ResearchView;
  onResearchViewChange?: (view: ResearchView) => void;
}) {
  const workspace = useWorkspace();
  if (workspace.loading && !workspace.user) {
    return <main className="screen-state"><span className="loading-mark" /><p>Открываем StudyFlow…</p></main>;
  }
  if (!workspace.user) {
    return (
      <main className="screen-state">
        <p>{workspace.error || "Для этого раздела нужно войти в аккаунт."}</p>
        <Link className="route-login-link" href="/">Перейти ко входу</Link>
      </main>
    );
  }

  return (
    <AppShell active={active} user={workspace.user} projects={researchMode ? workspace.projects : workspace.projects.filter((project) => !workspace.researchProjectIds.includes(project.id))} onSignOut={workspace.signOut} researchMode={researchMode} researchView={researchView} onResearchViewChange={onResearchViewChange}>
      <div className="dashboard-content route-content" data-glisse-backdrop="">
        <header className="route-heading">
          <div>
            <span className="eyebrow eyebrow-blue">ТВОЁ УЧЕБНОЕ ПРОСТРАНСТВО</span>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <Button aria-label="Обновить данные" className="refresh-button" icon={<RefreshCw />} onClick={() => void workspace.reload()}>
            <span>Обновить</span>
          </Button>
        </header>
        {workspace.error && <div className="data-error" role="alert"><span>{workspace.error}</span><button type="button" onClick={() => void workspace.reload()}>Повторить</button></div>}
        {children(workspace)}
      </div>
    </AppShell>
  );
}
