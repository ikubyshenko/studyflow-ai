"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Ellipsis, FileText, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { Button, Input, Menu, Modal } from "glisse";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { AuthScreen } from "@/components/auth-screen";
import { ProjectsSection, SummaryCards, TasksSection } from "@/components/dashboard-sections";
import { ProjectDeleteDialog, ProjectEditDialog, TaskCreateDialog } from "@/components/route-dialogs";
import { apiRequest, REFRESH_TOKEN_KEY, TOKEN_KEY } from "@/lib/api";
import { isFinished, nearestTaskDeadline } from "@/lib/format";
import type { Credentials, Project, ResearchProject, Task, User } from "@/lib/types";

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [researchProjectIds, setResearchProjectIds] = useState<number[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [booting, setBooting] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [savingForm, setSavingForm] = useState(false);
  const [showDocumentCallout, setShowDocumentCallout] = useState(true);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  const loadWorkspace = useCallback(async (token: string) => {
    setLoadingData(true);
    setDataError("");
    try {
      const [currentResearchProjects, nextProjects] = await Promise.all([
        apiRequest<ResearchProject[]>("/research/projects", token),
        apiRequest<Project[]>("/projects/", token),
      ]);
      const taskGroups = await Promise.all(
        nextProjects.map((project) => apiRequest<Task[]>(`/projects/${project.id}/tasks/`, token)),
      );
      setProjects(nextProjects);
      setTasks(taskGroups.flat());
      setResearchProjectIds(currentResearchProjects.map((project) => project.project_id));
      setSelectedProjectId((current) =>
        current !== null && nextProjects.some((project) => project.id === current) ? current : null,
      );
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "Не удалось загрузить данные.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  const restoreSession = useCallback(async () => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setBooting(false);
      return;
    }
    try {
      const currentUser = await apiRequest<User>("/auth/me", token);
      setUser(currentUser);
      await loadWorkspace(token);
    } catch {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    } finally {
      setBooting(false);
    }
  }, [loadWorkspace]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  async function handleAuthenticated(authenticatedUser: User, credentials: Credentials) {
    window.localStorage.setItem(TOKEN_KEY, credentials.access_token);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, credentials.refresh_token);
    setUser(authenticatedUser);
    await loadWorkspace(credentials.access_token);
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setFormError("");
    setSavingForm(true);
    try {
      const project = await apiRequest<Project>("/projects/", token, {
        method: "POST",
        body: JSON.stringify({ title: projectTitle.trim(), description: projectDescription.trim() || null }),
      });
      setProjects((current) => [...current, project]);
      setSelectedProjectId(project.id);
      setProjectTitle("");
      setProjectDescription("");
      setProjectModalOpen(false);
      void loadWorkspace(token);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Не удалось создать проект.");
    } finally {
      setSavingForm(false);
    }
  }

  async function handleTaskChecked(task: Task, checked: boolean) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setDataError("");
    try {
      const updated = await apiRequest<Task>(`/projects/${task.project_id}/tasks/${task.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status: checked ? "done" : "todo" }),
      });
      setTasks((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "Не удалось обновить задачу.");
    }
  }

  async function handleSubtaskChecked(task: Task, subtaskId: number, checked: boolean) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    try {
      await apiRequest<Task>(`/projects/${task.project_id}/tasks/${subtaskId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status: checked ? "done" : "todo" }),
      });
      await loadWorkspace(token);
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "Не удалось обновить подзадачу.");
    }
  }

  function signOut() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    setUser(null);
    setProjects([]);
    setTasks([]);
    setSelectedProjectId(null);
  }

  const visibleProjects = useMemo(
    () => {
      const ordinaryProjects = projects.filter((project) => !researchProjectIds.includes(project.id));
      return selectedProjectId === null ? ordinaryProjects : ordinaryProjects.filter((project) => project.id === selectedProjectId);
    },
    [projects, selectedProjectId, researchProjectIds],
  );
  const visibleTasks = useMemo(
    () => tasks
      .filter((task) => !researchProjectIds.includes(task.project_id))
      .filter((task) => selectedProjectId === null || task.project_id === selectedProjectId)
      .sort((a, b) => nearestTaskDeadline(a) - nearestTaskDeadline(b) || a.id - b.id),
    [tasks, selectedProjectId, researchProjectIds],
  );
  const projectNames = useMemo(() => new Map(projects.map((project) => [project.id, project.title])), [projects]);
  const unfinishedCount = visibleTasks.filter((task) => !isFinished(task.status)).length;
  const firstName = user?.full_name.trim().split(/\s+/)[0] ?? "";

  if (booting) {
    return <main className="screen-state"><span className="loading-mark" /><p>Открываем StudyFlow…</p></main>;
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <AppShell active="overview" user={user} projects={projects.filter((project) => !researchProjectIds.includes(project.id))} onSignOut={signOut}>
        <div className="dashboard-content" data-glisse-backdrop="">
          <section className="welcome-row" id="overview">
            <div>
              <div className="eyebrow eyebrow-blue">ТВОЁ УЧЕБНОЕ ПРОСТРАНСТВО</div>
              <h1>{firstName ? `Привет, ${firstName}` : "Привет"}<span className="greeting-period">.</span></h1>
              <p className="welcome-caption">Вот что сейчас происходит в твоих проектах.</p>
            </div>
            <div className="welcome-actions">
              <Button className="new-project-button" icon={<Plus />} onClick={() => { setFormError(""); setProjectModalOpen(true); }} variant="filled">
                <span>Новый проект</span>
              </Button>
              <Button aria-label="Обновить данные" className="refresh-button" icon={<RefreshCw />} onClick={() => {
                const token = window.localStorage.getItem(TOKEN_KEY);
                if (token) void loadWorkspace(token);
              }}>
                <span>Обновить</span>
              </Button>
            </div>
          </section>

          {dataError && (
            <div className="data-error" role="alert">
              <span>{dataError}</span>
              <button type="button" onClick={() => {
                const token = window.localStorage.getItem(TOKEN_KEY);
                if (token) void loadWorkspace(token);
              }}>Повторить</button>
            </div>
          )}

          <SummaryCards
            projectCount={selectedProjectId === null ? projects.length - researchProjectIds.length : 1}
            taskCount={visibleTasks.length}
            unfinishedCount={unfinishedCount}
            projectSelected={selectedProjectId !== null}
          />

          {showDocumentCallout && (
            <aside className="overview-callout">
              <span className="callout-icon"><FileText size={18} /></span>
              <div className="callout-copy"><strong>Материалы рядом с планом</strong><span>Загрузи конспекты и документы к своему проекту.</span></div>
              <Link href="/documents">К документам<Plus size={14} /></Link>
              <Button aria-label="Скрыть подсказку" className="callout-dismiss" icon={<X />} onClick={() => setShowDocumentCallout(false)} />
            </aside>
          )}

          <ProjectsSection
            projects={visibleProjects}
            tasks={tasks.filter((task) => !researchProjectIds.includes(task.project_id))}
            selectedProjectId={selectedProjectId}
            loading={loadingData}
            onSelectProject={setSelectedProjectId}
            onShowAll={() => setSelectedProjectId(null)}
            onCreateProject={() => { setFormError(""); setProjectModalOpen(true); }}
            projectActions={(project) => (
              <Menu
                aria-label={`Действия проекта «${project.title}»`}
                align="end"
                icon={<Ellipsis />}
                items={[
                  { label: "Изменить проект", icon: <Pencil />, onSelect: () => setEditingProject(project) },
                  "separator",
                  { label: "Удалить проект", icon: <Trash2 />, destructive: true, onSelect: () => setDeletingProject(project) },
                ]}
              />
            )}
          />

          <TasksSection
            title={selectedProjectId === null ? "Задачи" : projectNames.get(selectedProjectId) ?? "Задачи"}
            filtered={selectedProjectId !== null}
            tasks={visibleTasks}
            projectCount={projects.length - researchProjectIds.length}
            loading={loadingData}
            projectNames={projectNames}
            onAddTask={() => {
              setFormError("");
              setTaskModalOpen(true);
            }}
            onTaskChecked={(task, checked) => { void handleTaskChecked(task, checked); }}
            onSubtaskChecked={(task, subtaskId, checked) => { void handleSubtaskChecked(task, subtaskId, checked); }}
            onTaskUpdated={() => {
              const token = window.localStorage.getItem(TOKEN_KEY);
              if (token) return loadWorkspace(token);
            }}
          />

          <footer className="dashboard-footer">Один шаг за раз — и ты уже продвигаешься.</footer>
        </div>

      <Modal open={projectModalOpen} onOpenChange={setProjectModalOpen} size="sm">
        <Modal.Header>
          <Modal.Title>Новый проект</Modal.Title>
          <Modal.Close />
        </Modal.Header>
        <form id="project-create-form" onSubmit={handleCreateProject}>
          <Modal.Body>
            <div className="modal-form">
              <label className="field-label">
                Название проекта
                <Input aria-label="Название проекта" autoFocus maxLength={200} minLength={2} placeholder="Например, подготовка к экзамену" required value={projectTitle} onValueChange={setProjectTitle} />
              </label>
              <label className="field-label">
                <span>Короткое описание <span className="optional-label">необязательно</span></span>
                <textarea className="plain-textarea" maxLength={2000} placeholder="О чём этот проект?" rows={3} value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} />
              </label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
            </div>
          </Modal.Body>
        </form>
        <Modal.Footer>
          <Modal.Close>Отмена</Modal.Close>
          <Button form="project-create-form" type="submit" variant="filled" loading={savingForm}>Создать проект</Button>
        </Modal.Footer>
      </Modal>

      <TaskCreateDialog
        projects={projects}
        initialProjectId={selectedProjectId}
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        onCreated={(task) => {
          setSelectedProjectId(task.project_id);
          const token = window.localStorage.getItem(TOKEN_KEY);
          if (token) void loadWorkspace(token);
        }}
      />
      <ProjectEditDialog
        project={editingProject}
        onOpenChange={(open) => { if (!open) setEditingProject(null); }}
        onUpdated={() => {
          setEditingProject(null);
          const token = window.localStorage.getItem(TOKEN_KEY);
          if (token) void loadWorkspace(token);
        }}
      />
      <ProjectDeleteDialog
        project={deletingProject}
        onOpenChange={(open) => { if (!open) setDeletingProject(null); }}
        onDeleted={(project) => {
          setDeletingProject(null);
          if (selectedProjectId === project.id) setSelectedProjectId(null);
          const token = window.localStorage.getItem(TOKEN_KEY);
          if (token) void loadWorkspace(token);
        }}
      />
    </AppShell>
  );
}
