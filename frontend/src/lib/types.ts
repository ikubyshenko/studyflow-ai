export type User = {
  id: number;
  email: string;
  full_name: string;
};

export type Project = {
  id: number;
  title: string;
  description: string | null;
  status: string;
};

export type Task = {
  id: number;
  project_id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  research_phase?: ResearchPhase | null;
  deadline: string | null;
  subtasks: { id: number; title: string; status: string; deadline?: string | null }[];
};

export type ResearchPhase = "preparation" | "literature" | "practice" | "publication" | "report";
export type ResearchProject = {
  id: number;
  project_id: number;
  title: string;
  description: string | null;
  university: string | null;
  education_level: string;
  education_program: string | null;
  topic: string | null;
  final_deadline: string;
  created_at: string;
};
export type ResearchSource = {
  id: number;
  research_project_id: number;
  document_id: number | null;
  title: string;
  authors: string | null;
  publication_year: number | null;
  source_type: string;
  url: string | null;
  citation: string | null;
  notes: string | null;
  created_at: string;
};
export type ResearchJournalEntry = {
  id: number;
  research_project_id: number;
  entry_date: string;
  title: string;
  completed_work: string | null;
  results: string | null;
  issues: string | null;
  next_steps: string | null;
  created_at: string;
};
export type ResearchPlanTask = {
  title: string;
  description: string | null;
  deadline: string | null;
  priority: string;
  phase: ResearchPhase | null;
  subtasks: { title: string; deadline: string | null }[];
};
export type ResearchPlanAnalysis = { document_id: number; summary: string; tasks: ResearchPlanTask[] };

export type DocumentRecord = {
  id: number;
  project_id: number;
  filename: string;
  file_type: string;
  file_size: number;
  processing_status: string;
  created_at: string;
  analysis_status: string;
};

export type ExtractedTask = {
  title: string;
  description: string | null;
  deadline: string | null;
  priority: string;
  subtasks: { title: string }[];
};

export type DocumentAnalysis = {
  document_id: number;
  summary: string;
  tasks: ExtractedTask[];
};

export type Credentials = {
  access_token: string;
  refresh_token: string;
  token_type: string;
};
