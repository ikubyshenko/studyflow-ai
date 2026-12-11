"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, REFRESH_TOKEN_KEY, TOKEN_KEY } from "@/lib/api";
import type { Project, ResearchProject, Task, User } from "@/lib/types";

export function useWorkspace() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [researchProjectIds, setResearchProjectIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      router.replace("/");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const currentUser = await apiRequest<User>("/auth/me", token);
      const [currentResearchProjects, nextProjects] = await Promise.all([
        apiRequest<ResearchProject[]>("/research/projects", token),
        apiRequest<Project[]>("/projects/", token),
      ]);
      const taskGroups = await Promise.all(nextProjects.map((project) =>
        apiRequest<Task[]>(`/projects/${project.id}/tasks/`, token),
      ));
      setUser(currentUser);
      setProjects(nextProjects);
      setTasks(taskGroups.flat());
      setResearchProjectIds(currentResearchProjects.map((project) => project.project_id));
    } catch (requestError) {
      if (!window.localStorage.getItem(TOKEN_KEY)) {
        setUser(null);
        router.replace("/");
      } else {
        setError(requestError instanceof Error ? requestError.message : "Не удалось загрузить данные.");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const refreshWorkspace = () => { void reload(); };
    window.addEventListener("studyflow:workspace-reload", refreshWorkspace);
    return () => window.removeEventListener("studyflow:workspace-reload", refreshWorkspace);
  }, [reload]);

  const signOut = useCallback(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    router.replace("/");
  }, [router]);

  return { user, projects, tasks, researchProjectIds, loading, error, reload, signOut };
}
