"use client";

import Link from "next/link";
import { BookOpen, FileText, FolderKanban, LayoutDashboard, ListChecks, UserRound } from "lucide-react";
import { TabBar } from "glisse";

const items = [
  { value: "overview", label: "Обзор", icon: <LayoutDashboard />, href: "/" },
  { value: "projects", label: "Проекты", icon: <FolderKanban />, href: "/projects" },
  { value: "tasks", label: "Задачи", icon: <ListChecks />, href: "/tasks" },
  { value: "documents", label: "Документы", icon: <FileText />, href: "/documents" },
  { value: "research", label: "Research", icon: <BookOpen />, href: "/research" },
  { value: "profile", label: "Профиль", icon: <UserRound />, href: "/profile" },
];

export type AppSection = "overview" | "projects" | "tasks" | "documents" | "research" | "profile";

export function MobileTabBar({ active }: { active: AppSection }) {
  return (
    <nav className="mobile-tab-bar" aria-label="Основная навигация">
      <TabBar className="mobile-tab-control" items={items} defaultValue={active} link={Link} />
    </nav>
  );
}
