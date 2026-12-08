"use client";

import type { ReactNode } from "react";
import { Button } from "glisse";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import type { AppSection } from "@/components/mobile-tab-bar";
import { useWorkspace } from "@/lib/use-workspace";

export function WorkspacePage({
  active,
  title,
  description,
  children,
}: {
  active: AppSection;
  title: string;
  description: string;
  children: (workspace: ReturnType<typeof useWorkspace>) => ReactNode;
}) {
  const workspace = useWorkspace();
  if (workspace.loading && !workspace.user) {
    return <main className="screen-state"><span className="loading-mark" /><p>Открываем StudyFlow…</p></main>;
  }
  if (!workspace.user) {
    return (
      <main className="screen-state">
        <p>{workspace.error || "Для этого раздела нужно войти в аккаунт."}</p>
        <a className="route-login-link" href="/">Перейти ко входу</a>
      </main>
    );
  }

  return (
    <AppShell active={active} user={workspace.user} projects={workspace.projects} onSignOut={workspace.signOut}>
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
