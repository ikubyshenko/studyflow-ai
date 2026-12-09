"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CalendarDays, Ellipsis, FileText, FolderKanban, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { Button, Dialog, Input, Menu, Modal, Select } from "glisse";
import Link from "next/link";
import { ProjectsSection, SummaryCards, TasksSection } from "@/components/dashboard-sections";
import { ProjectCreateDialog, ProjectDeleteDialog, ProjectEditDialog, TaskCreateDialog } from "@/components/route-dialogs";
import { WorkspacePage } from "@/components/workspace-page";
import { apiRequest, authenticatedFetch, TOKEN_KEY } from "@/lib/api";
import { formatDeadline, isFinished, nearestTaskDeadline, statusLabel } from "@/lib/format";
import type { DocumentAnalysis, DocumentRecord, ExtractedTask, Project, Task } from "@/lib/types";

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
        const visibleProjects = selectedProjectId === null
          ? workspace.projects
          : workspace.projects.filter((project) => project.id === selectedProjectId);
        const visibleTasks = selectedProjectId === null
          ? []
          : workspace.tasks.filter((task) => task.project_id === selectedProjectId);
        const projectNames = new Map(workspace.projects.map((project) => [project.id, project.title]));
        return (
          <>
            <div className="route-action-row">
              <Button className="route-primary-action" icon={<Plus />} onClick={() => setCreateProjectOpen(true)} variant="filled">Новый проект</Button>
            </div>
            <SummaryCards
              projectCount={workspace.projects.length}
              taskCount={workspace.tasks.length}
              unfinishedCount={workspace.tasks.filter((task) => !isFinished(task.status)).length}
              projectSelected={false}
            />
            {actionError && <div className="data-error" role="alert">{actionError}</div>}
            <ProjectsSection
              projects={visibleProjects}
              tasks={workspace.tasks}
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
                projectCount={workspace.projects.length}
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
              projects={workspace.projects}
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
        const projectNames = new Map(workspace.projects.map((project) => [project.id, project.title]));
        const tasks = [...workspace.tasks].sort((a, b) => {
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
              projectCount={workspace.projects.length}
              taskCount={tasks.length}
              unfinishedCount={tasks.filter((task) => !isFinished(task.status)).length}
              projectSelected={false}
            />
            <TasksSection
              title={selectedDate ? "Задачи на выбранную дату" : "Все задачи"}
              filtered={false}
              subtitle={selectedDate ? "Задачи с дедлайном на эту дату" : "Ближайшие шаги по проектам"}
              tasks={visibleTasks}
              projectCount={workspace.projects.length}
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
              projects={workspace.projects}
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
