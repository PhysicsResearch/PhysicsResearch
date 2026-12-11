import type { TrainingSection } from "./config";

export type Role = "pending" | "member" | "admin";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  created_at: string;
  /** When an admin set the person inactive (they left the group); null while active. */
  left_at: string | null;
};

export type CustomField = { key: string; value: string };

export type Machine = {
  id: string;
  name: string;
  category: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  location: string | null;
  status: string;
  acquisition_date: string | null;
  cost: number | null;
  vendor: string | null;
  funding_source: string | null;
  warranty_until: string | null;
  manual_url: string | null;
  required_module_id: string | null;
  notes: string | null;
  custom_fields: CustomField[];
  created_at: string;
  updated_at: string;
};

/** A user may use a machine (granted by an admin). */
export type MachineAuthorization = {
  id: string;
  user_id: string;
  machine_id: string;
  note: string | null;
  granted_by: string | null;
  granted_at: string;
};

/** A machine blocked by someone from starts_at until ends_at (exclusive), or until cancelled_at. */
export type MachineBooking = {
  id: string;
  machine_id: string;
  user_id: string;
  starts_at: string;
  ends_at: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
  /** Set when cancelled after it had started (the booking is kept as a record). */
  cancelled_at: string | null;
  cancelled_by: string | null;
};

/** A user may use a chemical (granted by an admin). */
export type ChemicalAuthorization = {
  id: string;
  user_id: string;
  chemical_id: string;
  note: string | null;
  granted_by: string | null;
  granted_at: string;
};

export type TrainingAssignment = {
  id: string;
  user_id: string;
  module_id: string;
  note: string | null;
  assigned_by: string | null;
  assigned_at: string;
};

export type GuidePage = {
  id: string;
  section: TrainingSection;
  parent_id: string | null;
  slug: string;
  title: string;
  content: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
};

export type QuizAttempt = {
  id: string;
  user_id: string;
  part_id: string;
  score: number;
  passed: boolean;
  created_at: string;
};

export type MaintenanceLog = {
  id: string;
  machine_id: string;
  performed_on: string;
  kind: string;
  description: string;
  performed_by: string | null;
  cost: number | null;
  next_due: string | null;
  created_by: string | null;
  created_at: string;
};

export type Chemical = {
  id: string;
  name: string;
  cas_number: string | null;
  formula: string | null;
  category: string | null;
  supplier: string | null;
  catalog_number: string | null;
  product_url: string | null;
  quantity: number | null;
  unit: string | null;
  location: string | null;
  status: string;
  cost: number | null;
  intended_use: string | null;
  use_frequency: string | null;
  hazards: string[];
  sds_path: string | null;
  sds_url: string | null;
  received_on: string | null;
  expires_on: string | null;
  notes: string | null;
  custom_fields: CustomField[];
  created_at: string;
  updated_at: string;
};

export type Filament = {
  id: string;
  name: string;
  brand: string | null;
  material: string | null;
  color: string | null;
  diameter_mm: number | null;
  spool_weight_g: number | null;
  /** Number of spools. */
  quantity: number | null;
  /** Price per spool. */
  unit_price: number | null;
  supplier: string | null;
  product_url: string | null;
  status: string;
  ordered_on: string | null;
  received_on: string | null;
  location: string | null;
  notes: string | null;
  custom_fields: CustomField[];
  created_at: string;
  updated_at: string;
};

/** Someone worked with a chemical during a period (ended_on null = still ongoing). */
export type ChemicalWorkRecord = {
  id: string;
  chemical_id: string;
  user_id: string;
  started_on: string;
  ended_on: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type MaterialLeft = "yes" | "low" | "none";

/** One entry of the usage log: material taken out of the chemical or filament stock. */
export type Withdrawal = {
  id: string;
  chemical_id: string | null;
  filament_id: string | null;
  amount: number;
  unit: string | null;
  purpose: string;
  project: string | null;
  taken_on: string;
  material_left: MaterialLeft;
  user_id: string | null;
  created_at: string;
  edited_at: string | null;
  edited_by: string | null;
};

export type WithdrawalResult = {
  id: string;
  unit: string | null;
  quantity_before: number | null;
  quantity_after: number | null;
  status_before: string;
  status_after: string;
};

export type TrainingModule = {
  id: string;
  section: TrainingSection;
  title: string;
  description: string;
  is_published: boolean;
  pass_score: number;
  valid_months: number | null;
  sort_order: number;
  created_at: string;
};

export type TrainingPart = {
  id: string;
  module_id: string;
  title: string;
  content: string;
  video_url: string | null;
  sort_order: number;
  created_at: string;
};

export type QuizQuestion = {
  id: string;
  part_id: string;
  prompt: string;
  kind: "single" | "multiple";
  options: string[];
  image_path: string | null;
  sort_order: number;
  created_at: string;
};

export type QuizAnswerKey = {
  question_id: string;
  correct: number[];
  explanation: string | null;
};

export type TrainingProgress = {
  user_id: string;
  part_id: string;
  score: number | null;
  completed_at: string;
};

export type TrainingCompletion = {
  id: string;
  user_id: string;
  module_id: string;
  completed_at: string;
  signed_off_by: string | null;
  note: string | null;
};

export type QuizResult = {
  score: number;
  passed: boolean;
  correct: number;
  total: number;
  pass_score: number;
  module_completed: boolean;
  results: {
    question_id: string;
    correct: boolean;
    answer?: number[];
    explanation?: string | null;
  }[];
};
