"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProjectsRoute } from "@/components/section-routes";

function ProjectsPageContent() {
  const searchParams = useSearchParams();
  const projectValue = searchParams.get("project");
  const parsedProjectId = projectValue ? Number(projectValue) : null;
  const initialProjectId = parsedProjectId && Number.isSafeInteger(parsedProjectId) && parsedProjectId > 0 ? parsedProjectId : null;
  return <ProjectsRoute initialProjectId={initialProjectId} />;
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<main className="screen-state"><span className="loading-mark" /><p>Открываем проект…</p></main>}>
      <ProjectsPageContent />
    </Suspense>
  );
}
