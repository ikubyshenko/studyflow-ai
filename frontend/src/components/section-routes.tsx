"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { BookOpen, CalendarDays, CheckCircle2, ChevronDown, Ellipsis, ExternalLink, FileText, FolderKanban, Library, NotebookPen, Pencil, Plus, Trash2, UploadCloud, UserRound } from "lucide-react";
import { Button, Checkbox, Dialog, Input, Menu, Modal, Select } from "glisse";
import Link from "next/link";
import { ProjectsSection, SummaryCards, TasksSection } from "@/components/dashboard-sections";
import { ProjectCreateDialog, ProjectDeleteDialog, ProjectEditDialog, TaskCreateDialog } from "@/components/route-dialogs";
import { WorkspacePage } from "@/components/workspace-page";
import { apiRequest, authenticatedFetch, TOKEN_KEY } from "@/lib/api";
import { formatDeadline, isFinished, nearestTaskDeadline, statusLabel } from "@/lib/format";
import type { DocumentAnalysis, DocumentRecord, ExtractedTask, Project, ResearchJournalEntry, ResearchPlanAnalysis, ResearchPhase, ResearchProject, ResearchSource, Task } from "@/lib/types";
import type { ResearchView } from "@/components/app-shell";

export function ProjectsRoute({ initialProjectId = null }: { initialProjectId?: number | null }) {
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(initialProjectId);
  const [actionError, setActionError] = useState("");
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  useEffect(() => {
    setSelectedProjectId(initialProjectId);
  }, [initialProjectId]);

  async function updateTask(task: Task, checked: boolean, reload: () => Promise<void>) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await apiRequest<Task>(`/projects/${task.project_id}/tasks/${task.id}`, token, {
      method: "PATCH",
      body: JSON.stringify({ status: checked ? "done" : "todo" }),
    });
    await reload();
  }

  async function updateSubtask(task: Task, subtaskId: number, checked: boolean, reload: () => Promise<void>) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await apiRequest<Task>(`/projects/${task.project_id}/tasks/${subtaskId}`, token, {
      method: "PATCH",
      body: JSON.stringify({ status: checked ? "done" : "todo" }),
    });
    await reload();
  }

  return (
    <WorkspacePage active="projects" title="Проекты" description="Учебные направления, собранные в одном месте.">
      {(workspace) => {
        const ordinaryProjects = workspace.projects.filter((project) => !workspace.researchProjectIds.includes(project.id));
        const ordinaryTasks = workspace.tasks.filter((task) => !workspace.researchProjectIds.includes(task.project_id));
        const visibleProjects = selectedProjectId === null
          ? ordinaryProjects
          : ordinaryProjects.filter((project) => project.id === selectedProjectId);
        const visibleTasks = selectedProjectId === null
          ? []
          : ordinaryTasks.filter((task) => task.project_id === selectedProjectId);
        const projectNames = new Map(ordinaryProjects.map((project) => [project.id, project.title]));
        return (
          <>
            <div className="route-action-row">
              <Button className="route-primary-action" icon={<Plus />} onClick={() => setCreateProjectOpen(true)} variant="filled">Новый проект</Button>
            </div>
            <SummaryCards
              projectCount={ordinaryProjects.length}
              taskCount={ordinaryTasks.length}
              unfinishedCount={ordinaryTasks.filter((task) => !isFinished(task.status)).length}
              projectSelected={false}
            />
            {actionError && <div className="data-error" role="alert">{actionError}</div>}
            <ProjectsSection
              projects={visibleProjects}
              tasks={ordinaryTasks}
              selectedProjectId={selectedProjectId}
              loading={workspace.loading}
              onSelectProject={setSelectedProjectId}
              onShowAll={() => setSelectedProjectId(null)}
              onCreateProject={() => setCreateProjectOpen(true)}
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
            {selectedProjectId !== null && (
              <TasksSection
                title={visibleProjects[0]?.title ?? "Задачи проекта"}
                filtered
                tasks={visibleTasks}
                projectCount={ordinaryProjects.length}
                loading={workspace.loading}
                projectNames={projectNames}
                onAddTask={() => setCreateTaskOpen(true)}
                allowBulkDelete
                onTasksDeleted={workspace.reload}
                onTaskUpdated={workspace.reload}
                onTaskChecked={(task, checked) => {
                  void updateTask(task, checked, workspace.reload).catch((error: unknown) => {
                    setActionError(error instanceof Error ? error.message : "Не удалось обновить задачу.");
                  });
                }}
                onSubtaskChecked={(task, subtaskId, checked) => {
                  void updateSubtask(task, subtaskId, checked, workspace.reload).catch((error: unknown) => {
                    setActionError(error instanceof Error ? error.message : "Не удалось обновить подзадачу.");
                  });
                }}
              />
            )}
            <ProjectCreateDialog
              open={createProjectOpen}
              onOpenChange={setCreateProjectOpen}
              onCreated={(project) => {
                setSelectedProjectId(project.id);
                void workspace.reload();
              }}
            />
            <TaskCreateDialog
              projects={ordinaryProjects}
              initialProjectId={selectedProjectId}
              open={createTaskOpen}
              onOpenChange={setCreateTaskOpen}
              onCreated={() => { void workspace.reload(); }}
            />
            <ProjectEditDialog
              project={editingProject}
              onOpenChange={(open) => { if (!open) setEditingProject(null); }}
              onUpdated={() => { setEditingProject(null); void workspace.reload(); }}
            />
            <ProjectDeleteDialog
              project={deletingProject}
              onOpenChange={(open) => { if (!open) setDeletingProject(null); }}
              onDeleted={(project) => {
                setDeletingProject(null);
                if (selectedProjectId === project.id) setSelectedProjectId(null);
                void workspace.reload();
              }}
            />
          </>
        );
      }}
    </WorkspacePage>
  );
}

export function TasksRoute() {
  const [actionError, setActionError] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [sortBy, setSortBy] = useState<"deadline" | "priority">("deadline");
  async function updateTask(task: Task, checked: boolean, reload: () => Promise<void>) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await apiRequest<Task>(`/projects/${task.project_id}/tasks/${task.id}`, token, {
      method: "PATCH",
      body: JSON.stringify({ status: checked ? "done" : "todo" }),
    });
    await reload();
  }

  async function updateSubtask(task: Task, subtaskId: number, checked: boolean, reload: () => Promise<void>) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await apiRequest<Task>(`/projects/${task.project_id}/tasks/${subtaskId}`, token, {
      method: "PATCH",
      body: JSON.stringify({ status: checked ? "done" : "todo" }),
    });
    await reload();
  }

  return (
    <WorkspacePage active="tasks" title="Задачи" description="Следи за сроками и отмечай выполненное.">
      {(workspace) => {
        const ordinaryProjects = workspace.projects.filter((project) => !workspace.researchProjectIds.includes(project.id));
        const projectNames = new Map(ordinaryProjects.map((project) => [project.id, project.title]));
        const tasks = [...workspace.tasks.filter((task) => !workspace.researchProjectIds.includes(task.project_id))].sort((a, b) => {
          const aDeadline = nearestTaskDeadline(a);
          const bDeadline = nearestTaskDeadline(b);
          if (sortBy === "priority") {
            const rank = { high: 0, medium: 1, low: 2 } as const;
            const priorityOrder = rank[a.priority.toLowerCase() as keyof typeof rank] - rank[b.priority.toLowerCase() as keyof typeof rank];
            if (priorityOrder !== 0) return priorityOrder;
          }
          return (aDeadline - bDeadline) || (a.id - b.id);
        });
        const visibleTasks = selectedDate
          ? tasks.filter((task) =>
            (task.deadline && localDateKey(task.deadline) === selectedDate)
            || task.subtasks.some((subtask) => subtask.deadline && localDateKey(subtask.deadline) === selectedDate),
          )
          : tasks;
        return (
          <>
            <div className="tasks-date-filter">
              <label className="field-label">
                Дедлайны на дату
                <Input aria-label="Выбрать дату дедлайна" type="date" value={selectedDate} onValueChange={(value) => {
                  setSelectedDate(value);
                }} />
              </label>
              {selectedDate && <Button onClick={() => setSelectedDate("")}>Все даты</Button>}
              <label className="field-label">Сортировать<Select aria-label="Сортировка задач" items={[{ value: "deadline", label: "Ближайший дедлайн" }, { value: "priority", label: "Важность" }]} value={sortBy} onValueChange={(value) => setSortBy(value as "deadline" | "priority")} /></label>
            </div>
            <SummaryCards
              projectCount={workspace.projects.length - workspace.researchProjectIds.length}
              taskCount={tasks.length}
              unfinishedCount={tasks.filter((task) => !isFinished(task.status)).length}
              projectSelected={false}
            />
            <TasksSection
              title={selectedDate ? "Задачи на выбранную дату" : "Все задачи"}
              filtered={false}
              subtitle={selectedDate ? "Задачи с дедлайном на эту дату" : "Ближайшие шаги по проектам"}
              tasks={visibleTasks}
              projectCount={ordinaryProjects.length}
              loading={workspace.loading}
              projectNames={projectNames}
              onAddTask={() => setCreateTaskOpen(true)}
              allowBulkDelete
              onTasksDeleted={workspace.reload}
              onTaskUpdated={workspace.reload}
              onTaskChecked={(task, checked) => {
                void updateTask(task, checked, workspace.reload).catch((error: unknown) => {
                  setActionError(error instanceof Error ? error.message : "Не удалось обновить задачу.");
                });
              }}
              onSubtaskChecked={(task, subtaskId, checked) => {
                void updateSubtask(task, subtaskId, checked, workspace.reload).catch((error: unknown) => {
                  setActionError(error instanceof Error ? error.message : "Не удалось обновить подзадачу.");
                });
              }}
            />
            {actionError && <div className="data-error" role="alert">{actionError}</div>}
            <TaskCreateDialog
              projects={ordinaryProjects}
              open={createTaskOpen}
              onOpenChange={setCreateTaskOpen}
              onCreated={() => { void workspace.reload(); }}
            />
          </>
        );
      }}
    </WorkspacePage>
  );
}

function DocumentsContent({
  projects,
  reloadWorkspace,
}: {
  projects: Project[];
  reloadWorkspace: () => Promise<void>;
}) {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [analysisPending, setAnalysisPending] = useState<{ document: DocumentRecord; result: DocumentAnalysis } | null>(null);
  const [missingDeadline, setMissingDeadline] = useState("");
  const [analyzingDocumentId, setAnalyzingDocumentId] = useState<number | null>(null);
  const [deletingDocument, setDeletingDocument] = useState<DocumentRecord | null>(null);
  const [previewDocument, setPreviewDocument] = useState<{ filename: string; text: string } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const projectKey = projects.map((project) => project.id).join(",");

  useEffect(() => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token || !projectKey) {
      setDocuments([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    const projectIds = projectKey.split(",").map(Number);
    Promise.all(projectIds.map((projectId) =>
      apiRequest<DocumentRecord[]>(`/projects/${projectId}/documents/`, token),
    )).then((groups) => {
      if (active) setDocuments(groups.flat().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    }).catch((requestError) => {
      if (active) setError(requestError instanceof Error ? requestError.message : "Не удалось загрузить документы.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [projectKey]);

  async function analyzeDocument(document: DocumentRecord) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setAnalyzingDocumentId(document.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<DocumentAnalysis>(`/documents/${document.id}/analyze`, token, { method: "POST" });
      if (result.tasks.length === 0) {
        setError(`В документе «${document.filename}» не нашлось задач для создания.`);
        return;
      }
      if (result.tasks.some((task) => !task.deadline)) {
        setAnalysisPending({ document, result });
        setMissingDeadline("");
        return;
      }
      await confirmAnalysis(document, result.tasks);
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : "Не удалось разобрать документ.");
    } finally {
      setAnalyzingDocumentId(null);
    }
  }

  async function confirmAnalysis(document: DocumentRecord, tasks: ExtractedTask[]) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await apiRequest<Task[]>(`/documents/${document.id}/confirm`, token, {
      method: "POST",
      body: JSON.stringify({ tasks }),
    });
    setDocuments((current) => current.map((item) => item.id === document.id ? { ...item, analysis_status: "confirmed" } : item));
    setAnalysisPending(null);
    setNotice(`Задачи из «${document.filename}» добавлены в проект.`);
    await reloadWorkspace();
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem(TOKEN_KEY);
    const projectId = selectedProjectId || String(projects[0]?.id ?? "");
    if (!token || !projectId || !selectedFile) return;
    const formData = new FormData();
    formData.append("file", selectedFile);
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const added = await apiRequest<DocumentRecord>(`/projects/${projectId}/documents/`, token, {
        method: "POST",
        body: formData,
      });
      setDocuments((current) => [added, ...current]);
      setSelectedFile(null);
      const input = window.document.getElementById("document-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await analyzeDocument(added);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Не удалось завершить обработку документа.");
    } finally {
      setUploading(false);
    }
  }

  async function openDocument(document: DocumentRecord) {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    if (document.file_type.includes("wordprocessingml")) {
      setLoadingPreview(true);
      setError("");
      try {
        const preview = await apiRequest<{ filename: string; text: string }>(`/projects/${document.project_id}/documents/${document.id}/text`, token);
        setPreviewDocument(preview);
      } catch (previewError) {
        setError(previewError instanceof Error ? previewError.message : "Не удалось открыть документ.");
      } finally {
        setLoadingPreview(false);
      }
      return;
    }
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setError("");
    setNotice("");
    try {
      const response = await authenticatedFetch(`/projects/${document.project_id}/documents/${document.id}/file`, token);
      if (!response.ok) throw new Error("Не удалось открыть файл документа.");
      const fileUrl = URL.createObjectURL(await response.blob());
      if (tab) tab.location.href = fileUrl;
      else {
        const link = window.document.createElement("a");
        link.href = fileUrl;
        link.download = document.filename;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60_000);
    } catch (openError) {
      tab?.close();
      setError(openError instanceof Error ? openError.message : "Не удалось открыть документ.");
    }
  }

  async function removeDocument() {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token || !deletingDocument) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await apiRequest<void>(`/projects/${deletingDocument.project_id}/documents/${deletingDocument.id}`, token, { method: "DELETE" });
      setDocuments((current) => current.filter((item) => item.id !== deletingDocument.id));
      setNotice(`Документ «${deletingDocument.filename}» удалён. Связанные задачи остались в проекте.`);
      setDeletingDocument(null);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Не удалось удалить документ.");
    } finally {
      setDeleting(false);
    }
  }

  const projectNames = useMemo(() => new Map(projects.map((project) => [project.id, project.title])), [projects]);

  if (projects.length === 0) {
    return (
      <div className="empty-panel route-empty-panel">
        <div className="empty-icon"><FolderKanban size={20} /></div>
        <strong>Сначала создай проект</strong>
        <span>Документы прикрепляются к проекту, чтобы материалы и задачи были рядом.</span>
        <Link className="route-inline-link" href="/projects">Открыть проекты</Link>
      </div>
    );
  }

  return (
    <>
      <section className="content-section document-upload-section">
        <div className="section-heading"><div><h2>Добавить материал</h2><p>PDF или DOCX, до 10 МБ</p></div></div>
        <form className="document-upload-form" onSubmit={uploadDocument}>
          <label className="field-label">
            Проект
            <Select aria-label="Проект документа" items={projects.map((project) => ({ value: String(project.id), label: project.title }))} value={selectedProjectId || String(projects[0].id)} onValueChange={setSelectedProjectId} />
          </label>
          <label className="field-label document-file-label">
            Файл
            <input id="document-file" className="document-file-input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} />
          </label>
          <Button className="document-upload-button" disabled={!selectedFile} icon={<Plus />} type="submit" variant="filled" loading={uploading}>Загрузить</Button>
        </form>
        {error && <p className="form-error document-error" role="alert">{error}</p>}
        {notice && <p className="data-success" role="status">{notice}</p>}
      </section>

      <section className="content-section">
        <div className="section-heading"><div><h2>Документы</h2><p>Материалы по всем проектам</p></div><span className="task-total">{documents.length} файлов</span></div>
        {loading ? (
          <div className="section-loading"><span className="loading-mark loading-mark-small" />Загружаем документы…</div>
        ) : documents.length === 0 ? (
          <div className="empty-panel empty-panel-compact"><div className="empty-icon"><FileText size={20} /></div><strong>Пока нет документов</strong><span>Загруженные PDF и DOCX появятся здесь.</span></div>
        ) : (
          <div className="document-list">
            {documents.map((item) => (
              <article className="document-row" key={item.id}>
                <button className="document-icon document-open-icon" aria-label={`Открыть ${item.filename}`} onClick={() => void openDocument(item)} type="button"><FileText size={18} /></button>
                <span className="document-copy"><strong>{item.filename}</strong><small>{projectNames.get(item.project_id) ?? "Проект"} · {formatFileSize(item.file_size)}</small></span>
                <span className={`document-status document-status-${item.processing_status}`}>{item.analysis_status === "confirmed" ? "Задачи созданы" : item.processing_status === "completed" ? "Готов" : statusLabel(item.processing_status)}</span>
                <time>{formatDeadline(item.created_at)}</time>
                <Menu
                  aria-label={`Действия с документом «${item.filename}»`}
                  align="end"
                  items={[
                    { label: loadingPreview ? "Открываю…" : "Открыть документ", icon: <FileText />, disabled: loadingPreview, onSelect: () => { void openDocument(item); } },
                    { label: analyzingDocumentId === item.id ? "Разбираю…" : item.analysis_status === "confirmed" ? "Разобрать ещё раз" : "Разобрать на задачи", icon: <CalendarDays />, disabled: analyzingDocumentId === item.id, onSelect: () => { void analyzeDocument(item); } },
                    "separator",
                    { label: "Удалить документ", icon: <Trash2 />, destructive: true, onSelect: () => setDeletingDocument(item) },
                  ]}
                />
              </article>
            ))}
          </div>
        )}
      </section>

      <Modal open={analysisPending !== null} onOpenChange={(open) => { if (!open) setAnalysisPending(null); }} size="sm">
        <Modal.Header><Modal.Title>Добавить сроки задачам?</Modal.Title><Modal.Close /></Modal.Header>
        <Modal.Body>
          <div className="modal-form">
            <p className="analysis-summary">{analysisPending?.result.summary}</p>
            <p className="analysis-deadline-hint">Для {analysisPending?.result.tasks.filter((task) => !task.deadline).length} задач в документе срок не указан. Можно назначить одну дату всем задачам без дедлайна или создать их без срока.</p>
            <ul className="analysis-task-list">{analysisPending?.result.tasks.map((task, index) => <li key={`${index}-${task.title}`}><span>{task.title}</span><small>{task.deadline ? `Срок: ${task.deadline}` : "Срок не указан"}</small></li>)}</ul>
            <label className="field-label">Дедлайн для задач без срока<Input aria-label="Дедлайн для задач без срока" type="date" value={missingDeadline} onValueChange={setMissingDeadline} /></label>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button onClick={() => {
            if (!analysisPending) return;
            void confirmAnalysis(analysisPending.document, analysisPending.result.tasks).catch((confirmError) => setError(confirmError instanceof Error ? confirmError.message : "Не удалось создать задачи."));
          }}>Создать без сроков</Button>
          <Button disabled={!missingDeadline} icon={<CalendarDays />} onClick={() => {
            if (!analysisPending) return;
            const tasks = analysisPending.result.tasks.map((task) => task.deadline ? task : { ...task, deadline: missingDeadline });
            void confirmAnalysis(analysisPending.document, tasks).catch((confirmError) => setError(confirmError instanceof Error ? confirmError.message : "Не удалось создать задачи."));
          }} variant="filled">Указать срок</Button>
        </Modal.Footer>
      </Modal>

      <Modal open={previewDocument !== null} onOpenChange={(open) => { if (!open) setPreviewDocument(null); }} size="lg">
        <Modal.Header><Modal.Title>{previewDocument?.filename ?? "Документ"}</Modal.Title><Modal.Close /></Modal.Header>
        <Modal.Body>
          {previewDocument?.text ? <pre className="document-text-preview">{previewDocument.text}</pre> : <p className="analysis-deadline-hint">В документе не удалось распознать текст.</p>}
        </Modal.Body>
      </Modal>

      <Dialog
        open={deletingDocument !== null}
        onOpenChange={(open) => { if (!open && !deleting) setDeletingDocument(null); }}
        title={`Удалить «${deletingDocument?.filename ?? "документ"}»?`}
        description="Файл будет удалён из проекта. Задачи, созданные из него, останутся в списке задач."
        actions={<><Button onClick={() => setDeletingDocument(null)}>Отмена</Button><Button destructive loading={deleting} onClick={() => { void removeDocument(); }}>Удалить</Button></>}
      />
    </>
  );
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function localDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function DocumentsRoute() {
  return (
    <WorkspacePage active="documents" title="Документы" description="Материалы, прикреплённые к учебным проектам.">
      {(workspace) => <DocumentsContent projects={workspace.projects} reloadWorkspace={workspace.reload} />}
    </WorkspacePage>
  );
}

function phaseTitle(phase: ResearchPhase) {
  return ({ preparation: "Постановка задачи", literature: "Литературный обзор", practice: "Практическая часть", publication: "Апробация и публикации", report: "Отчётность" } as const)[phase];
}

function ResearchPhaseList({
  stages,
  tasks,
  onOpenTask,
}: {
  stages: readonly (readonly [ResearchPhase, string, string])[];
  tasks: Task[];
  onOpenTask: (task: Task) => void;
}) {
  const [expandedPhase, setExpandedPhase] = useState<ResearchPhase | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set());
  const [taskStatusOverrides, setTaskStatusOverrides] = useState<Map<number, string>>(new Map());
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<number>>(new Set());
  const [toggleError, setToggleError] = useState("");
  const token = typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);

  async function updateStatus(task: Task, itemId: number, checked: boolean) {
    if (!token) return;
    setPendingTaskIds((current) => new Set(current).add(itemId)); setToggleError("");
    try {
      const updated = await apiRequest<Task>(`/projects/${task.project_id}/tasks/${itemId}`, token, { method: "PATCH", body: JSON.stringify({ status: checked ? "done" : "todo" }) });
      setTaskStatusOverrides((current) => new Map(current).set(itemId, updated.status));
      window.dispatchEvent(new Event("studyflow:workspace-reload"));
    } catch (error) { setToggleError(error instanceof Error ? error.message : "Не удалось обновить статус задачи."); }
    finally { setPendingTaskIds((current) => { const next = new Set(current); next.delete(itemId); return next; }); }
  }

  return <ol className="research-stage-list">{stages.map(([phase, title], index) => {
    const phaseTasks = tasks.filter((task) => task.research_phase === phase);
    const deadlines = phaseTasks.flatMap((task) => [task.deadline, ...task.subtasks.map((subtask) => subtask.deadline ?? null)]).filter((deadline): deadline is string => Boolean(deadline)).sort();
    const dateRange = deadlines.length ? deadlines[0] === deadlines[deadlines.length - 1] ? formatDeadline(deadlines[0]) : `${formatDeadline(deadlines[0])} — ${formatDeadline(deadlines[deadlines.length - 1])}` : "Даты не заданы";
    const isOpen = expandedPhase === phase;
    return <li className={`research-stage-item ${isOpen ? "research-stage-item-open" : ""}`} key={phase}>
      <button aria-expanded={isOpen} className="research-stage" onClick={() => setExpandedPhase((current) => current === phase ? null : phase)} type="button">
        <span className="research-stage-number">{String(phaseTasks.length || index + 1).padStart(2, "0")}</span>
        <span className="research-stage-copy"><strong>{title}</strong><small>{phaseTasks.length ? `${phaseTasks.filter((task) => isFinished(task.status)).length} из ${phaseTasks.length} задач завершено` : "Пока нет задач этого этапа"}</small></span>
        <span className="research-stage-period">{dateRange}</span><ChevronDown className={`research-stage-chevron ${isOpen ? "research-stage-chevron-open" : ""}`} size={15} />
      </button>
      {isOpen && <div className="research-phase-tasks">{phaseTasks.length ? phaseTasks.map((task) => {
        const taskOpen = expandedTasks.has(task.id);
        return <article className="research-phase-task" key={task.id}>
          <div className="research-phase-task-heading"><Checkbox aria-label={(isFinished(taskStatusOverrides.get(task.id) ?? task.status) ? "Вернуть в работу: " : "Завершить задачу: ") + task.title} checked={isFinished(taskStatusOverrides.get(task.id) ?? task.status)} disabled={pendingTaskIds.has(task.id)} onCheckedChange={(checked) => void updateStatus(task, task.id, checked)} /><button className={`research-phase-task-open ${isFinished(taskStatusOverrides.get(task.id) ?? task.status) ? "research-phase-task-done" : ""}`} onClick={() => onOpenTask(task)} type="button">{task.title}</button><span>{formatDeadline(task.deadline) ?? statusLabel(taskStatusOverrides.get(task.id) ?? task.status)}</span>{task.subtasks.length > 0 && <button aria-label={`${taskOpen ? "Свернуть" : "Развернуть"} подзадачи задачи ${task.title}`} aria-expanded={taskOpen} className="research-phase-task-toggle" onClick={() => setExpandedTasks((current) => { const next = new Set(current); if (taskOpen) next.delete(task.id); else next.add(task.id); return next; })} type="button"><ChevronDown className={taskOpen ? "research-stage-chevron-open" : ""} size={14} /></button>}</div>
          {taskOpen && <ul>{task.subtasks.map((subtask) => <li key={subtask.id}><Checkbox aria-label={(isFinished(taskStatusOverrides.get(subtask.id) ?? subtask.status) ? "Вернуть подзадачу в работу: " : "Завершить подзадачу: ") + subtask.title} checked={isFinished(taskStatusOverrides.get(subtask.id) ?? subtask.status)} disabled={pendingTaskIds.has(subtask.id)} onCheckedChange={(checked) => void updateStatus(task, subtask.id, checked)} /><span className={isFinished(taskStatusOverrides.get(subtask.id) ?? subtask.status) ? "research-phase-task-done" : ""}>{subtask.title}</span>{subtask.deadline && <time>{formatDeadline(subtask.deadline)}</time>}</li>)}</ul>}
        </article>;
      }) : <p className="research-phase-empty">Задачи этого этапа появятся после разбора индивидуального плана.</p>}</div>}
    </li>;
  })}{toggleError && <li className="research-phase-toggle-error" role="alert">{toggleError}</li>}</ol>;
}

function ResearchJournalPanel({ researchId, createOpen, onCreateOpenChange }: { researchId: number; createOpen: boolean; onCreateOpenChange: (open: boolean) => void }) {
  const [entries, setEntries] = useState<ResearchJournalEntry[]>([]);
  const [title, setTitle] = useState("");
  const [entryDate, setEntryDate] = useState("");
  const [work, setWork] = useState("");
  const [results, setResults] = useState("");
  const [issues, setIssues] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [viewingEntry, setViewingEntry] = useState<ResearchJournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const token = typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);

  useEffect(() => { if (createOpen && !entryDate) setEntryDate(new Date().toISOString().slice(0, 10)); }, [createOpen, entryDate]);
  useEffect(() => {
    if (!token) return;
    let active = true;
    apiRequest<ResearchJournalEntry[]>(`/research/projects/${researchId}/journal`, token).then((items) => { if (active) setEntries(items); }).catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Не удалось загрузить журнал."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [researchId, token]);

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSaving(true); setError("");
    try {
      const entry = await apiRequest<ResearchJournalEntry>(`/research/projects/${researchId}/journal`, token, { method: "POST", body: JSON.stringify({ entry_date: entryDate, title, completed_work: work || null, results: results || null, issues: issues || null, next_steps: nextSteps || null }) });
      setEntries((items) => [entry, ...items]); setTitle(""); setWork(""); setResults(""); setIssues(""); setNextSteps(""); onCreateOpenChange(false);
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Не удалось сохранить запись."); }
    finally { setSaving(false); }
  }

  async function removeEntry(entryId: number) {
    if (!token) return;
    try { await apiRequest<void>(`/research/projects/${researchId}/journal/${entryId}`, token, { method: "DELETE" }); setEntries((items) => items.filter((entry) => entry.id !== entryId)); setViewingEntry((entry) => entry?.id === entryId ? null : entry); }
    catch (removeError) { setError(removeError instanceof Error ? removeError.message : "Не удалось удалить запись."); }
  }

  return <section className="research-journal-layout">
    <div className="research-main-panel">
      <div className="section-heading"><div><h2>Записи исследования</h2><p>Нажми на запись, чтобы открыть её полностью</p></div><span className="research-count-pill">{entries.length} {entries.length === 1 ? "запись" : "записей"}</span></div>
      {error && <div className="data-error" role="alert">{error}</div>}
      {loading ? <div className="section-loading">Загружаем журнал…</div> : entries.length === 0 ? <div className="research-library-empty"><NotebookPen size={22} /><span>Записей пока нет. Создай первую через кнопку вверху.</span></div> : <div className="research-journal-list">{entries.map((entry) => <article className="research-journal-card" key={entry.id}><button className="research-journal-open" onClick={() => setViewingEntry(entry)} type="button"><time>{formatDeadline(entry.entry_date)}</time><strong>{entry.title}</strong><span>{entry.completed_work || entry.results || entry.issues || entry.next_steps || "Открой запись, чтобы посмотреть подробности."}</span><small>Открыть запись →</small></button><button aria-label={`Удалить запись «${entry.title}»`} className="research-journal-delete" onClick={() => void removeEntry(entry.id)} type="button"><Trash2 size={14} /></button></article>)}</div>}
    </div>
    <Modal open={createOpen} onOpenChange={onCreateOpenChange} size="md"><Modal.Header><Modal.Title>Создать запись</Modal.Title><Modal.Close /></Modal.Header><Modal.Body><form className="research-journal-form" onSubmit={(event) => { void saveEntry(event); }}><label className="field-label">Дата<Input required type="date" value={entryDate} onValueChange={setEntryDate} /></label><label className="field-label">Заголовок<Input required value={title} onValueChange={setTitle} placeholder="Что изучал сегодня?" /></label><label className="field-label">Что сделано<Input value={work} onValueChange={setWork} placeholder="Работа за сегодня" /></label><label className="field-label">Результаты<Input value={results} onValueChange={setResults} placeholder="Полученные результаты" /></label><label className="field-label">Сложности<Input value={issues} onValueChange={setIssues} placeholder="Что помешало или требует внимания" /></label><label className="field-label">Следующие шаги<Input value={nextSteps} onValueChange={setNextSteps} placeholder="Что планируется дальше" /></label>{error && <div className="data-error" role="alert">{error}</div>}<Button loading={saving} type="submit" variant="filled">Сохранить запись</Button></form></Modal.Body></Modal>
    <Modal open={viewingEntry !== null} onOpenChange={(open) => { if (!open) setViewingEntry(null); }} size="md"><Modal.Header><Modal.Title>{viewingEntry?.title ?? "Запись журнала"}</Modal.Title><Modal.Close /></Modal.Header><Modal.Body>{viewingEntry && <div className="research-journal-detail"><time>{formatDeadline(viewingEntry.entry_date)}</time>{viewingEntry.completed_work && <section><h3>Что сделано</h3><p>{viewingEntry.completed_work}</p></section>}{viewingEntry.results && <section><h3>Результаты</h3><p>{viewingEntry.results}</p></section>}{viewingEntry.issues && <section><h3>Сложности</h3><p>{viewingEntry.issues}</p></section>}{viewingEntry.next_steps && <section><h3>Следующие шаги</h3><p>{viewingEntry.next_steps}</p></section>}</div>}</Modal.Body></Modal>
  </section>;
}

export function ResearchRoute() {
  const [researchView, setResearchView] = useState<ResearchView>("overview");
  const [deleteResearchDialogOpen, setDeleteResearchDialogOpen] = useState(false);
  const [deletingResearch, setDeletingResearch] = useState(false);
  const [viewingResearchTask, setViewingResearchTask] = useState<Task | null>(null);
  const [createResearchTaskOpen, setCreateResearchTaskOpen] = useState(false);
  const [createJournalEntryOpen, setCreateJournalEntryOpen] = useState(false);
  const [deletingResearchDocument, setDeletingResearchDocument] = useState<DocumentRecord | null>(null);
  const [deletingResearchDocumentBusy, setDeletingResearchDocumentBusy] = useState(false);
  const [previewResearchDocument, setPreviewResearchDocument] = useState<{ filename: string; text: string } | null>(null);
  const [openingResearchDocumentId, setOpeningResearchDocumentId] = useState<number | null>(null);
  const [researchProjects, setResearchProjects] = useState<ResearchProject[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sources, setSources] = useState<ResearchSource[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loadingResearch, setLoadingResearch] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analysis, setAnalysis] = useState<{ documentId: number; result: ResearchPlanAnalysis } | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectUniversity, setProjectUniversity] = useState("Kozybayev University");
  const [projectTopic, setProjectTopic] = useState("");
  const [projectProgram, setProjectProgram] = useState("");
  const [projectLevel, setProjectLevel] = useState("bachelor");
  const [projectDeadline, setProjectDeadline] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceAuthors, setSourceAuthors] = useState("");
  const [sourceYear, setSourceYear] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceNotes, setSourceNotes] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(2000, 0, 1));
  const [selectedDay, setSelectedDay] = useState("2000-01-01");
  const token = typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);

  useEffect(() => {
    const today = new Date();
    setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDay(localDateKey(today.toISOString()));
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiRequest<ResearchProject[]>("/research/projects", token).then((items) => {
      if (!active) return;
      setResearchProjects(items);
      setSelectedId((current) => current ?? items[0]?.id ?? null);
    }).catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Не удалось загрузить исследования.");
    }).finally(() => { if (active) setLoadingResearch(false); });
    return () => { active = false; };
  }, [token]);

  const currentResearch = researchProjects.find((item) => item.id === selectedId) ?? null;
  const selectedResearchProjectId = currentResearch?.id;
  const selectedResearchBaseProjectId = currentResearch?.project_id;
  useEffect(() => {
    if (!token || !selectedResearchProjectId || !selectedResearchBaseProjectId) return;
    let active = true;
    Promise.all([
      apiRequest<ResearchSource[]>(`/research/projects/${selectedResearchProjectId}/sources`, token),
      apiRequest<DocumentRecord[]>(`/projects/${selectedResearchBaseProjectId}/documents/`, token),
    ]).then(([nextSources, nextDocuments]) => {
      if (!active) return;
      setSources(nextSources);
      setDocuments(nextDocuments);
    }).catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Не удалось загрузить материалы."); });
    return () => { active = false; };
  }, [token, selectedResearchProjectId, selectedResearchBaseProjectId]);

  async function createResearchProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSaving(true); setError("");
    try {
      const created = await apiRequest<ResearchProject>("/research/projects", token, { method: "POST", body: JSON.stringify({ title: projectTitle, university: projectUniversity || null, topic: projectTopic || null, education_program: projectProgram || null, education_level: projectLevel, final_deadline: `${projectDeadline}T23:59:59` }) });
      setResearchProjects((items) => [created, ...items]); setSelectedId(created.id); setCreating(false); setProjectTitle(""); setProjectTopic(""); setProjectProgram(""); setProjectDeadline("");
    } catch (createError) { setError(createError instanceof Error ? createError.message : "Не удалось создать исследование."); }
    finally { setSaving(false); }
  }

  async function uploadPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !currentResearch || !file) return;
    const form = new FormData(); form.append("file", file);
    setUploading(true); setError(""); setNotice("");
    try {
      const document = await apiRequest<DocumentRecord>(`/projects/${currentResearch.project_id}/documents/`, token, { method: "POST", body: form });
      setDocuments((items) => [document, ...items]);
      const source = await apiRequest<ResearchSource>(`/research/projects/${currentResearch.id}/sources`, token, { method: "POST", body: JSON.stringify({ title: document.filename, source_type: "plan", document_id: document.id }) });
      setSources((items) => [source, ...items]);
      const result = await apiRequest<ResearchPlanAnalysis>(`/research/projects/${currentResearch.id}/documents/${document.id}/analyze`, token, { method: "POST" });
      if (result.tasks.length === 0) { setError("В документе не нашлось этапов или задач НИРД. Проверь, что это текстовый PDF или DOCX с индивидуальным планом."); return; }
      setAnalysis({ documentId: document.id, result }); setFile(null);
    } catch (uploadError) { setError(uploadError instanceof Error ? uploadError.message : "Не удалось разобрать индивидуальный план."); }
    finally { setUploading(false); }
  }

  async function openResearchDocument(document: DocumentRecord) {
    if (!token) return;
    if (document.file_type.includes("wordprocessingml")) {
      setOpeningResearchDocumentId(document.id); setError("");
      try {
        const preview = await apiRequest<{ filename: string; text: string }>(`/projects/${document.project_id}/documents/${document.id}/text`, token);
        setPreviewResearchDocument(preview);
      } catch (openError) { setError(openError instanceof Error ? openError.message : "Не удалось открыть документ."); }
      finally { setOpeningResearchDocumentId(null); }
      return;
    }
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setError("");
    try {
      const response = await authenticatedFetch(`/projects/${document.project_id}/documents/${document.id}/file`, token);
      if (!response.ok) throw new Error("Не удалось открыть файл документа.");
      const fileUrl = URL.createObjectURL(await response.blob());
      if (tab) tab.location.href = fileUrl;
      else {
        const link = window.document.createElement("a");
        link.href = fileUrl; link.download = document.filename; link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60_000);
    } catch (openError) {
      tab?.close();
      setError(openError instanceof Error ? openError.message : "Не удалось открыть документ.");
    }
  }

  async function confirmPlan(reloadWorkspace?: () => Promise<void>) {
    if (!token || !currentResearch || !analysis) return;
    setSaving(true); setError("");
    try {
      await apiRequest<Task[]>(`/research/projects/${currentResearch.id}/documents/${analysis.documentId}/confirm`, token, { method: "POST", body: JSON.stringify({ tasks: analysis.result.tasks }) });
      setAnalysis(null); setResearchView("plan"); setNotice("Этапы и подзадачи добавлены в план с рассчитанными сроками.");
      await reloadWorkspace?.();
    } catch (confirmError) { setError(confirmError instanceof Error ? confirmError.message : "Не удалось сохранить план."); }
    finally { setSaving(false); }
  }

  async function addSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !currentResearch) return;
    setSaving(true); setError("");
    try {
      const created = await apiRequest<ResearchSource>(`/research/projects/${currentResearch.id}/sources`, token, { method: "POST", body: JSON.stringify({ title: sourceTitle, authors: sourceAuthors || null, publication_year: sourceYear ? Number(sourceYear.slice(0, 4)) : null, source_type: "article", url: sourceUrl || null, notes: sourceNotes || null }) });
      setSources((items) => [created, ...items]); setSourceTitle(""); setSourceAuthors(""); setSourceYear(""); setSourceUrl(""); setSourceNotes("");
    } catch (sourceError) { setError(sourceError instanceof Error ? sourceError.message : "Не удалось добавить источник."); }
    finally { setSaving(false); }
  }

  async function removeResearchDocument() {
    if (!token || !deletingResearchDocument) return;
    setDeletingResearchDocumentBusy(true); setError("");
    try {
      await apiRequest<void>(`/projects/${deletingResearchDocument.project_id}/documents/${deletingResearchDocument.id}`, token, { method: "DELETE" });
      setDocuments((items) => items.filter((item) => item.id !== deletingResearchDocument.id));
      setSources((items) => items.map((source) => source.document_id === deletingResearchDocument.id ? { ...source, document_id: null } : source));
      setNotice(`Документ «${deletingResearchDocument.filename}» удалён.`);
      setDeletingResearchDocument(null);
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Не удалось удалить документ."); }
    finally { setDeletingResearchDocumentBusy(false); }
  }

  async function removeSource(source: ResearchSource) {
    if (!token || !currentResearch) return;
    try { await apiRequest<void>(`/research/projects/${currentResearch.id}/sources/${source.id}`, token, { method: "DELETE" }); setSources((items) => items.filter((item) => item.id !== source.id)); }
    catch (removeError) { setError(removeError instanceof Error ? removeError.message : "Не удалось удалить материал."); }
  }

  const stages = [
    ["preparation", "Постановка задачи", ""], ["literature", "Литературный обзор и методология", ""], ["practice", "Практическая часть", ""], ["publication", "Апробация и публикации", ""], ["report", "Оформление и отчётность", ""],
  ] as const;
  const viewTitle: Record<ResearchView, string> = { overview: "Обзор исследования", plan: "План НИРД", tasks: "Задачи исследования", library: "Библиотека материалов", calendar: "Календарь исследования", journal: "Журнал исследования", manage: "Управление исследованием" };

  return (
    <WorkspacePage active="research" title={viewTitle[researchView]} description={currentResearch ? currentResearch.title : "Исследовательские проекты, планы и материалы в одном пространстве."} researchMode researchView={researchView} onResearchViewChange={setResearchView}>
      {(workspace) => {
        const tasks = currentResearch ? workspace.tasks.filter((task) => task.project_id === currentResearch.project_id) : [];
        const doneCount = tasks.filter((task) => isFinished(task.status)).length;
        const progress = tasks.length ? Math.round(doneCount / tasks.length * 100) : 0;
        const allCalendarDates = new Map<string, Task[]>();
        for (const task of tasks) {
          if (task.deadline) { const key = localDateKey(task.deadline); allCalendarDates.set(key, [...(allCalendarDates.get(key) ?? []), task]); }
          for (const subtask of task.subtasks) if (subtask.deadline) { const key = localDateKey(subtask.deadline); allCalendarDates.set(key, [...(allCalendarDates.get(key) ?? []), { ...task, id: subtask.id, title: subtask.title, deadline: subtask.deadline }]); }
        }
        const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
        const monthDays = Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate() }, (_, index) => new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index + 1));
        const leadingDays = (monthStart.getDay() + 6) % 7;
        const dayTasks = allCalendarDates.get(selectedDay) ?? [];
        async function deleteCurrentResearch() {
          if (!token || !currentResearch) return;
          setDeletingResearch(true); setError("");
          try {
            await apiRequest<void>(`/research/projects/${currentResearch.id}`, token, { method: "DELETE" });
            const remaining = researchProjects.filter((item) => item.id !== currentResearch.id);
            setResearchProjects(remaining); setSelectedId(remaining[0]?.id ?? null); setResearchView("overview");
            setDeleteResearchDialogOpen(false); setNotice("Исследование и связанные задачи удалены.");
            await workspace.reload();
          } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Не удалось удалить исследование."); }
          finally { setDeletingResearch(false); }
        }
        return (
          <>
            <Dialog open={deleteResearchDialogOpen} onOpenChange={setDeleteResearchDialogOpen} title="Удалить исследование?" description={currentResearch ? `«${currentResearch.title}», все связанные задачи, подзадачи, документы и материалы будут удалены.` : "Исследование и связанные с ним данные будут удалены."} actions={<><Button onClick={() => setDeleteResearchDialogOpen(false)}>Отмена</Button><Button destructive loading={deletingResearch} onClick={() => void deleteCurrentResearch()}>Удалить исследование</Button></>} />
            <Dialog open={deletingResearchDocument !== null} onOpenChange={(open) => { if (!open) setDeletingResearchDocument(null); }} title="Удалить документ?" description={deletingResearchDocument ? `Документ «${deletingResearchDocument.filename}» будет удалён из проекта.` : "Документ будет удалён из проекта."} actions={<><Button onClick={() => setDeletingResearchDocument(null)}>Отмена</Button><Button destructive loading={deletingResearchDocumentBusy} onClick={() => void removeResearchDocument()}>Удалить</Button></>} />
            <Modal open={previewResearchDocument !== null} onOpenChange={(open) => { if (!open) setPreviewResearchDocument(null); }} size="lg"><Modal.Header><Modal.Title>{previewResearchDocument?.filename ?? "Документ"}</Modal.Title><Modal.Close /></Modal.Header><Modal.Body>{previewResearchDocument?.text ? <pre className="document-text-preview">{previewResearchDocument.text}</pre> : <p className="analysis-deadline-hint">В документе не удалось распознать текст.</p>}</Modal.Body></Modal>
            <nav className="research-mobile-nav" aria-label="Навигация Research">{(["overview", "plan", "tasks", "library", "calendar", "journal", "manage"] as ResearchView[]).map((view) => <button className={researchView === view ? "research-mobile-nav-active" : ""} key={view} onClick={() => setResearchView(view)} type="button">{viewTitle[view].replace(" исследования", "")}</button>)}</nav>
            {error && <div className="data-error" role="alert">{error}</div>}{notice && <div className="data-success" role="status">{notice}</div>}
            <div className="research-project-switcher">{researchProjects.length > 0 && <label className="field-label">Исследовательский проект<Select aria-label="Выбрать исследовательский проект" items={researchProjects.map((item) => ({ value: String(item.id), label: item.title }))} value={currentResearch ? String(currentResearch.id) : ""} onValueChange={(value) => setSelectedId(Number(value))} /></label>}<Button icon={<Plus />} onClick={() => researchView === "journal" ? setCreateJournalEntryOpen(true) : setCreating((value) => !value)} variant="filled">{researchView === "journal" ? "Создать запись" : "Новое исследование"}</Button></div>
            {creating && <form className="research-create-card" onSubmit={(event) => { void createResearchProject(event); }}><div className="section-heading"><div><h2>Новое исследование</h2><p>Создадим связанный проект StudyFlow с отдельными настройками НИРД.</p></div></div><div className="research-form-grid"><label className="field-label">Название проекта<Input required minLength={2} value={projectTitle} onValueChange={setProjectTitle} placeholder="Например, AI в образовании" /></label><label className="field-label">Тема исследования<Input value={projectTopic} onValueChange={setProjectTopic} placeholder="Тема или направление" /></label><label className="field-label">Университет<Input value={projectUniversity} onValueChange={setProjectUniversity} placeholder="Университет" /></label><label className="field-label">Образовательная программа<Input value={projectProgram} onValueChange={setProjectProgram} placeholder="Программа / специальность" /></label><label className="field-label">Уровень<Select aria-label="Уровень обучения" items={[{ value: "bachelor", label: "Бакалавриат" }, { value: "master", label: "Магистратура" }, { value: "doctoral", label: "Докторантура" }]} value={projectLevel} onValueChange={setProjectLevel} /></label><label className="field-label">Финальный дедлайн<Input required type="date" value={projectDeadline} onValueChange={setProjectDeadline} /></label></div><div className="research-actions"><Button loading={saving} type="submit" variant="filled">Создать исследование</Button><Button onClick={() => setCreating(false)} type="button">Отмена</Button></div></form>}
            {loadingResearch ? <div className="section-loading">Загружаем исследования…</div> : !currentResearch ? <div className="empty-panel research-empty"><div className="empty-icon"><BookOpen size={20} /></div><strong>Начни с исследовательского проекта</strong><span>Укажи финальный срок — StudyFlow Research распланирует этапы НИРД относительно него.</span><Button icon={<Plus />} onClick={() => setCreating(true)} variant="filled">Создать исследование</Button></div> : (
              <>
                {researchView === "overview" && <>
                  <section className="research-hero"><div className="research-hero-copy"><span className="eyebrow eyebrow-blue">{currentResearch.university ?? "RESEARCH WORKSPACE"}</span><h2>{currentResearch.topic || currentResearch.title}</h2><p>{currentResearch.education_program || "Исследовательский проект"} · {({ bachelor: "Бакалавриат", master: "Магистратура", doctoral: "Докторантура" } as Record<string, string>)[currentResearch.education_level] ?? currentResearch.education_level} · итоговый срок {formatDeadline(currentResearch.final_deadline)}</p><div className="research-actions"><Button onClick={() => setResearchView("plan")} variant="filled">Открыть план НИРД</Button><Button onClick={() => setResearchView("library")}>Библиотека материалов</Button></div></div><div className="research-progress-card"><span>Прогресс задач исследования</span><strong>{progress}%</strong><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><small>{doneCount} из {tasks.length} задач завершено</small></div></section>
                  <section className="content-section research-layout"><div className="research-main-panel"><div className="section-heading"><div><h2>Этапы НИРД</h2><p>Нажми на этап, чтобы открыть задачи и подзадачи</p></div><button className="text-action" onClick={() => setResearchView("plan")} type="button">План и документы →</button></div><ResearchPhaseList stages={stages} tasks={tasks} onOpenTask={setViewingResearchTask} /></div><aside className="research-side-panel"><span className="eyebrow eyebrow-blue">МАТЕРИАЛЫ</span><h2>Рабочая библиотека</h2><p>Статьи, документы и источники связаны с этим исследованием.</p><div className="research-shortcuts"><button onClick={() => setResearchView("library")} type="button"><span>Записи библиотеки</span><small>{sources.length} источников</small></button><button onClick={() => setResearchView("calendar")} type="button"><span>Ближайший срок</span><small>{formatDeadline(tasks.filter((task) => task.deadline && !isFinished(task.status)).map((task) => task.deadline!).sort()[0] ?? currentResearch.final_deadline)}</small></button><button onClick={() => setResearchView("tasks")} type="button"><span>Все задачи</span><small>{tasks.length} в исследовании</small></button></div></aside></section>
                </>}
                {researchView === "plan" && <section className="research-workspace-panel"><div className="section-heading"><div><h2>План исследования</h2><p>Загрузи индивидуальный план НИРД в PDF или DOCX. AI извлечёт требования, задачи и этапы.</p></div><span className="research-final-deadline">Финальный срок · {formatDeadline(currentResearch.final_deadline)}</span></div><form className="research-upload-form" onSubmit={(event) => { void uploadPlan(event); }}><label className="research-file-picker"><UploadCloud size={20} /><span>{file?.name ?? "Выбери индивидуальный план НИРД"}</span><small>PDF или DOCX · будет добавлен в библиотеку материалов</small><input accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => setFile(event.target.files?.[0] ?? null)} type="file" /></label><Button disabled={!file} loading={uploading} type="submit" variant="filled">Загрузить и разобрать</Button></form>{documents.length > 0 && <div className="research-document-list"><h3>Документы проекта</h3>{documents.map((doc) => <div className="research-document-row" key={doc.id}><FileText size={16} /><button className="research-document-open" disabled={openingResearchDocumentId === doc.id} onClick={() => void openResearchDocument(doc)} type="button">{openingResearchDocumentId === doc.id ? "Открываем…" : doc.filename}</button><small>{doc.analysis_status === "confirmed" ? "Задачи созданы" : doc.processing_status === "completed" ? "Готов к разбору" : "Обрабатывается"}</small><Menu aria-label={`Действия с документом ${doc.filename}`} align="end" icon={<Ellipsis />} items={[{ label: "Удалить документ", icon: <Trash2 />, destructive: true, onSelect: () => setDeletingResearchDocument(doc) }]} /></div>)}</div>}<ol className="research-stage-list research-stage-list-bordered">{stages.map(([phase, title, period]) => <li className="research-stage" key={phase}><span className="research-stage-number">{String(tasks.filter((task) => task.research_phase === phase).length).padStart(2, "0")}</span><div><strong>{title}</strong><p>{tasks.filter((task) => task.research_phase === phase).length ? `${tasks.filter((task) => task.research_phase === phase).length} задач в плане` : "Ещё нет задач этого этапа"}</p></div><span className="research-stage-period">{period}</span></li>)}</ol></section>}
                {researchView === "tasks" && <><div className="route-action-row"><Button className="route-primary-action" icon={<Plus />} onClick={() => setCreateResearchTaskOpen(true)} variant="filled">Добавить задачу</Button></div><TasksSection title="Задачи исследования" filtered subtitle="Нажми на название задачи, чтобы увидеть полное описание; стрелка раскрывает подзадачи." tasks={tasks} projectCount={workspace.projects.length} loading={workspace.loading} projectNames={new Map(workspace.projects.map((project) => [project.id, project.title]))} onAddTask={() => setCreateResearchTaskOpen(true)} allowBulkDelete onTasksDeleted={workspace.reload} onTaskUpdated={workspace.reload} onTaskChecked={(task, checked) => { const accessToken = window.localStorage.getItem(TOKEN_KEY); if (!accessToken) return; void apiRequest<Task>(`/projects/${task.project_id}/tasks/${task.id}`, accessToken, { method: "PATCH", body: JSON.stringify({ status: checked ? "done" : "todo" }) }).then(workspace.reload).catch((taskError) => setError(taskError instanceof Error ? taskError.message : "Не удалось обновить задачу.")); }} onSubtaskChecked={(task, subtaskId, checked) => { const accessToken = window.localStorage.getItem(TOKEN_KEY); if (!accessToken) return; void apiRequest<Task>(`/projects/${task.project_id}/tasks/${subtaskId}`, accessToken, { method: "PATCH", body: JSON.stringify({ status: checked ? "done" : "todo" }) }).then(workspace.reload).catch((taskError) => setError(taskError instanceof Error ? taskError.message : "Не удалось обновить подзадачу.")); }} /><TaskCreateDialog projects={workspace.projects} initialProjectId={currentResearch.project_id} open={createResearchTaskOpen} onOpenChange={setCreateResearchTaskOpen} onCreated={() => { void workspace.reload(); }} /></>}
                {researchView === "library" && <section className="research-library-layout"><div className="research-main-panel"><div className="section-heading"><div><h2>Библиотека материалов</h2><p>Источники и документы, связанные с {currentResearch.title}</p></div><span className="research-count-pill">{sources.length}</span></div>{sources.length === 0 ? <div className="research-library-empty"><Library size={22} /><span>Добавь научную статью, ссылку или загрузи план НИРД во вкладке «План».</span></div> : <div className="research-source-list">{sources.map((source) => <article key={source.id} className="research-source-card"><div className="research-source-icon"><BookOpen size={17} /></div><div className="research-source-content"><strong>{source.title}</strong><p>{[source.authors, source.publication_year, source.source_type === "plan" ? "План НИРД" : "Научный источник"].filter(Boolean).join(" · ")}</p>{source.notes && <small>{source.notes}</small>}{source.document_id && documents.find((doc) => doc.id === source.document_id) && <small className="research-attached-document"><FileText size={13} />{documents.find((doc) => doc.id === source.document_id)?.filename}</small>}</div>{source.url && <a aria-label="Открыть источник" href={source.url} rel="noreferrer" target="_blank"><ExternalLink size={15} /></a>}{source.id > 0 && <button aria-label={`Удалить ${source.title}`} onClick={() => void removeSource(source)} type="button"><Trash2 size={15} /></button>}</article>)}</div>}</div><form className="research-source-form" onSubmit={(event) => { void addSource(event); }}><span className="eyebrow eyebrow-blue">НОВЫЙ ИСТОЧНИК</span><h2>Добавить материал</h2><label className="field-label">Название<Input required value={sourceTitle} onValueChange={setSourceTitle} placeholder="Название статьи или книги" /></label><label className="field-label">Авторы<Input value={sourceAuthors} onValueChange={setSourceAuthors} placeholder="Авторы" /></label><div className="research-form-grid research-form-grid-compact"><label className="field-label research-year-field">Год<Input aria-label="Год публикации" required type="date" value={sourceYear} onValueChange={setSourceYear} /></label><label className="field-label">Ссылка<Input type="url" value={sourceUrl} onValueChange={setSourceUrl} placeholder="https://…" /></label></div><label className="field-label">Заметки<Input value={sourceNotes} onValueChange={setSourceNotes} placeholder="Ключевые выводы, цитаты…" /></label><Button disabled={!sourceTitle.trim()} loading={saving} icon={<Plus />} type="submit" variant="filled">Добавить в библиотеку</Button></form></section>}
                {researchView === "calendar" && <section className="research-calendar-layout"><div className="research-calendar-panel"><div className="section-heading"><div><h2>Календарь исследования</h2><p>Дедлайны этапов и подзадач от AI плана</p></div><div className="research-calendar-controls"><button aria-label="Предыдущий месяц" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))} type="button">‹</button><strong>{new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(calendarMonth)}</strong><button aria-label="Следующий месяц" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))} type="button">›</button></div></div><div className="research-calendar-grid">{["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => <span className="research-calendar-weekday" key={day}>{day}</span>)}{Array.from({ length: leadingDays }, (_, index) => <span aria-hidden="true" className="research-calendar-blank" key={`blank-${index}`} />)}{monthDays.map((day) => { const dateKey = localDateKey(day.toISOString()); const hasItems = allCalendarDates.has(dateKey); return <button aria-label={`${day.getDate()} ${hasItems ? "есть задачи" : ""}`} className={`${selectedDay === dateKey ? "research-calendar-selected" : ""} ${hasItems ? "research-calendar-has-items" : ""}`} key={dateKey} onClick={() => setSelectedDay(dateKey)} type="button"><span>{day.getDate()}</span>{hasItems && <i />}</button>; })}</div><div className="research-calendar-footer"><span>●</span> Дедлайн задачи или подзадачи <span className="research-calendar-final-dot">◆</span> Финальный дедлайн</div></div><aside className="research-calendar-day"><span className="eyebrow eyebrow-blue">ПЛАН НА ДЕНЬ</span><h2>{new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(`${selectedDay}T12:00:00`))}</h2>{selectedDay === localDateKey(currentResearch.final_deadline) && <p className="research-final-date-marker">Финальный дедлайн</p>}{dayTasks.length ? dayTasks.map((task, index) => <article key={`${task.id}-${index}`}><span className="research-calendar-task-dot" /><div><strong>{task.title}</strong><small>{task.research_phase ? phaseTitle(task.research_phase) : "Исследовательская задача"}</small></div></article>) : selectedDay !== localDateKey(currentResearch.final_deadline) ? <p className="research-empty-day">На эту дату задач не запланировано.</p> : null}</aside></section>}
                {researchView === "journal" && <ResearchJournalPanel researchId={currentResearch.id} createOpen={createJournalEntryOpen} onCreateOpenChange={setCreateJournalEntryOpen} />}
                {researchView === "manage" && <section className="research-manage-panel"><div className="section-heading"><div><h2>Управление исследованием</h2><p>Настройки выбранного исследования и действия с его данными.</p></div></div><div className="research-manage-details"><span className="eyebrow eyebrow-blue">ВЫБРАННЫЙ ПРОЕКТ</span><h3>{currentResearch.title}</h3><p>{currentResearch.topic || "Тема исследования не указана"}</p><div><span>Образовательная программа</span><strong>{currentResearch.education_program || "Не указана"}</strong></div><div><span>Уровень</span><strong>{({ bachelor: "Бакалавриат", master: "Магистратура", doctoral: "Докторантура" } as Record<string, string>)[currentResearch.education_level] ?? currentResearch.education_level}</strong></div><div><span>Финальный срок</span><strong>{formatDeadline(currentResearch.final_deadline)}</strong></div></div><div className="research-danger-zone"><div><strong>Удалить исследование</strong><p>Вместе с исследованием будут удалены его задачи, подзадачи, документы и материалы.</p></div><Button destructive icon={<Trash2 />} onClick={() => setDeleteResearchDialogOpen(true)}>Удалить исследование</Button></div></section>}
              </>
            )}
            {researchView === "plan" && <div className="research-plan-phase-list"><ResearchPhaseList stages={stages} tasks={tasks} onOpenTask={setViewingResearchTask} /></div>}
            <Modal open={viewingResearchTask !== null} onOpenChange={(open) => { if (!open) setViewingResearchTask(null); }} size="md"><Modal.Header><Modal.Title>{viewingResearchTask?.title ?? "Задача"}</Modal.Title><Modal.Close /></Modal.Header><Modal.Body><div className="task-details-modal"><span>{viewingResearchTask?.research_phase ? phaseTitle(viewingResearchTask.research_phase) : "Исследовательская задача"}{viewingResearchTask?.deadline ? ` · ${formatDeadline(viewingResearchTask.deadline)}` : ""}</span><p>{viewingResearchTask?.description || "Для этой задачи описание не добавлено."}</p>{viewingResearchTask && viewingResearchTask.subtasks.length > 0 && <section><h3>Подзадачи</h3>{viewingResearchTask.subtasks.map((subtask) => <div key={subtask.id}><strong>{subtask.title}</strong>{subtask.deadline && <time>{formatDeadline(subtask.deadline)}</time>}</div>)}</section>}</div></Modal.Body></Modal>
            <Modal open={analysis !== null} onOpenChange={(open) => { if (!open) setAnalysis(null); }} size="lg"><Modal.Header><Modal.Title>План НИРД готов к проверке</Modal.Title><Modal.Close /></Modal.Header><Modal.Body>{analysis && <div className="research-analysis-review"><p>{analysis.result.summary}</p><p className="research-review-note">Проверь распознанные требования и рассчитанные сроки перед добавлением их в проект. Явные даты из документа имеют приоритет.</p><ol>{analysis.result.tasks.map((task, index) => <li key={`${index}-${task.title}`}><div><strong>{task.title}</strong><span>{task.phase ? phaseTitle(task.phase) : "Этап исследования"} · {formatDeadline(task.deadline)}</span></div><ul>{task.subtasks.map((subtask, subIndex) => <li key={`${subIndex}-${subtask.title}`}>{subtask.title}<time>{formatDeadline(subtask.deadline)}</time></li>)}</ul></li>)}</ol></div>}</Modal.Body><Modal.Footer><Button onClick={() => setAnalysis(null)}>Отмена</Button><Button loading={saving} icon={<CheckCircle2 />} onClick={() => void confirmPlan(workspace.reload)} variant="filled">Добавить этапы в план</Button></Modal.Footer></Modal>
          </>
        );
      }}
    </WorkspacePage>
  );
}

export function ProfileRoute() {
  return (
    <WorkspacePage active="profile" title="Профиль" description="Информация об аккаунте StudyFlow.">
      {(workspace) => (
        <section className="profile-card">
          <div className="profile-avatar"><UserRound size={24} /></div>
          <div className="profile-card-heading"><span className="eyebrow eyebrow-blue">АККАУНТ</span><h2>{workspace.user?.full_name}</h2><p>{workspace.user?.email}</p></div>
          <div className="profile-details">
            <div><span>Имя</span><strong>{workspace.user?.full_name}</strong></div>
            <div><span>Электронная почта</span><strong>{workspace.user?.email}</strong></div>
            <div><span>Проектов</span><strong>{workspace.projects.length}</strong></div>
          </div>
          <Button className="profile-signout" onClick={workspace.signOut}>Выйти из аккаунта</Button>
        </section>
      )}
    </WorkspacePage>
  );
}
