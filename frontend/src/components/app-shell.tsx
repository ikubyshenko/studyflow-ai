"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowLeft, BookOpen, CalendarDays, FileText, FolderKanban, LayoutDashboard, Library, ListChecks, LogOut, NotebookPen, PanelLeftClose, PanelLeftOpen, Settings2, UserRound } from "lucide-react";
import { MobileTabBar, type AppSection } from "@/components/mobile-tab-bar";
import type { Project, User } from "@/lib/types";

const sections: { id: AppSection; label: string; href: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Обзор", href: "/", icon: LayoutDashboard },
  { id: "projects", label: "Проекты", href: "/projects", icon: FolderKanban },
  { id: "tasks", label: "Задачи", href: "/tasks", icon: ListChecks },
  { id: "documents", label: "Документы", href: "/documents", icon: FileText },
  { id: "research", label: "StudyFlow Research", href: "/research", icon: BookOpen },
  { id: "profile", label: "Профиль", href: "/profile", icon: UserRound },
];

export type ResearchView = "overview" | "plan" | "tasks" | "library" | "calendar" | "journal" | "manage";
const researchSections: { id: ResearchView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Обзор исследования", icon: LayoutDashboard },
  { id: "plan", label: "План НИРД", icon: ListChecks },
  { id: "tasks", label: "Задачи", icon: ListChecks },
  { id: "library", label: "Библиотека материалов", icon: Library },
  { id: "calendar", label: "Календарь", icon: CalendarDays },
  { id: "journal", label: "Журнал", icon: NotebookPen },
  { id: "manage", label: "Управление исследованием", icon: Settings2 },
];

export function AppShell({
  active,
  user,
  projects,
  onSignOut,
  researchMode = false,
  researchView = "overview",
  onResearchViewChange,
  children,
}: {
  active: AppSection;
  user: User;
  projects: Project[];
  onSignOut: () => void;
  researchMode?: boolean;
  researchView?: ResearchView;
  onResearchViewChange?: (view: ResearchView) => void;
  children: ReactNode;
}) {
  const [sidebarHidden, setSidebarHidden] = useState(false);
  useEffect(() => {
    setSidebarHidden(window.localStorage.getItem("studyflow.sidebar.hidden") === "true");
  }, []);
  const title = researchMode ? (researchSections.find((section) => section.id === researchView)?.label ?? "StudyFlow Research") : sections.find((section) => section.id === active)?.label ?? "StudyFlow";
  const initial = user.full_name.trim().slice(0, 1).toLocaleUpperCase("ru-RU") || "?";

  return (
    <main className={`workspace ${sidebarHidden ? "workspace-sidebar-hidden" : ""}`}>
      <aside className="sidebar">
        {researchMode ? (
          <>
            <Link className="research-return-link" href="/" aria-label="Вернуться в StudyFlow"><ArrowLeft size={15} />Вернуться в StudyFlow</Link>
            <Link className="brand research-brand" href="/research" aria-label="StudyFlow Research">
              <Image alt="" className="brand-icon brand-icon-image" height={128} src="/logo/mark128.png" width={128} />
              <span><strong>StudyFlow</strong><small>Research</small></span>
            </Link>
            <span className="sidebar-section-label">ИССЛЕДОВАТЕЛЬСКОЕ ПРОСТРАНСТВО</span>
            <nav className="desktop-app-nav" aria-label="Разделы Research">
              {researchSections.map(({ id, label, icon: Icon }) => (
                <button aria-current={researchView === id ? "page" : undefined} className={`nav-item research-nav-button ${researchView === id ? "nav-item-active" : ""}`} key={id} onClick={() => onResearchViewChange?.(id)} type="button">
                  <span className="nav-icon"><Icon size={17} /></span>{label}
                </button>
              ))}
            </nav>
          </>
        ) : (
          <>
            <Link className="brand" href="/" aria-label="StudyFlow — обзор">
              <Image alt="" className="brand-icon brand-icon-image" height={128} src="/logo/mark128.png" width={128} />
              <span>studyflow</span>
            </Link>
            <span className="sidebar-section-label">РАБОЧЕЕ ПРОСТРАНСТВО</span>
            <nav className="desktop-app-nav" aria-label="Разделы приложения">
              {sections.map(({ id, label, href, icon: Icon }) => (
                <Link aria-current={active === id ? "page" : undefined} className={`nav-item ${active === id ? "nav-item-active" : ""}`} href={href} key={id}>
                  <span className="nav-icon"><Icon size={17} /></span>{label}
                </Link>
              ))}
            </nav>
          </>
        )}
        {!researchMode && <div className="sidebar-project-heading">
          <span className="sidebar-section-label">МОИ ПРОЕКТЫ</span>
          <span className="project-count">{projects.length}</span>
        </div>}
        {!researchMode && <nav className="project-nav" aria-label="Проекты">
          {projects.slice(0, 6).map((project, index) => (
            <Link className="project-nav-item" href={`/projects?project=${project.id}`} key={project.id}>
              <span className={`project-dot project-dot-${index % 5}`} />
              <span className="project-nav-title">{project.title}</span>
            </Link>
          ))}
        </nav>}
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="user-avatar">{initial}</span>
            <span className="sidebar-user-copy"><strong>{user.full_name}</strong><small>{user.email}</small></span>
          </div>
          <button className="signout-button" type="button" onClick={onSignOut} aria-label="Выйти из аккаунта" title="Выйти">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="topbar-start">
            {researchMode && <Link className="research-topbar-back" href="/" aria-label="Вернуться в StudyFlow"><ArrowLeft size={16} /><span>StudyFlow</span></Link>}
            <button className="sidebar-toggle" type="button" aria-label={sidebarHidden ? "Показать боковую панель" : "Скрыть боковую панель"} aria-pressed={sidebarHidden} title={sidebarHidden ? "Показать боковую панель" : "Скрыть боковую панель"} onClick={() => {
              const nextHidden = !sidebarHidden;
              window.localStorage.setItem("studyflow.sidebar.hidden", String(nextHidden));
              setSidebarHidden(nextHidden);
            }}>
              {sidebarHidden ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <div className="breadcrumb"><span>{researchMode ? "StudyFlow Research" : "StudyFlow"}</span><span className="breadcrumb-divider">/</span><strong>{title}</strong></div>
          </div>
          <div className="topbar-user"><span>{user.full_name.split(/\s+/)[0]}</span><span className="user-avatar user-avatar-small">{initial}</span></div>
        </header>
        {children}
      </section>
      {!researchMode && <MobileTabBar active={active} />}
    </main>
  );
}
