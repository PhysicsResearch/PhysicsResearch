/**
 * Site-wide settings and the option lists used in forms.
 *
 * Edit this file to rename things or to add/remove options. Values are stored
 * as plain text in the database, so adding a new option never needs a database
 * change. If you remove an option that is still in use, those records keep
 * their old value and it is shown as-is.
 */

export const site = {
  groupName: "Physics Research",
  tagline: "Research group",
  labName: "RealizeLab",
  labDescription:
    "Our 3D printing and fabrication lab: machine inventory and maintenance, chemical safety and user training.",
  clusterName: "Computing & Data",
  clusterDescription: "The group's computer cluster and research data: resources for simulations and data analysis.",
  /** Used to format dates and money. */
  locale: "en-GB",
  timeZone: "Europe/Amsterdam",
  currency: "EUR",
};

/** Parts of the site that have their own trainings (stored in training_modules.section). */
export const trainingSections = [
  { value: "realizelab", label: site.labName, href: "/realizelab" },
  { value: "computing", label: site.clusterName, href: "/computing" },
] as const;

export type TrainingSection = (typeof trainingSections)[number]["value"];

export const trainingSectionLabel = (value: string) => trainingSections.find((s) => s.value === value)?.label ?? value;

export type Tone = "green" | "amber" | "red" | "gray" | "blue";

export type Option = { value: string; label: string; tone?: Tone };

export const machineStatuses: Option[] = [
  { value: "operational", label: "Operational", tone: "green" },
  { value: "maintenance", label: "Under maintenance", tone: "amber" },
  { value: "out_of_service", label: "Out of service", tone: "red" },
  { value: "retired", label: "Retired", tone: "gray" },
];

/** Suggestions only: any category can be typed in the form. */
export const machineCategories = [
  "FDM 3D printer",
  "Resin (SLA/DLP) 3D printer",
  "Laser cutter",
  "Circular saw",
  "CNC machine",
  "Post-processing (wash/cure)",
  "Drying / storage",
  "Hand / power tool",
  "Mixer / stirrer",
  "Inspection / measurement",
  "Computer",
  "Other",
];

export const maintenanceKinds: Option[] = [
  { value: "routine", label: "Routine maintenance", tone: "blue" },
  { value: "cleaning", label: "Cleaning", tone: "blue" },
  { value: "calibration", label: "Calibration", tone: "blue" },
  { value: "inspection", label: "Inspection", tone: "gray" },
  { value: "repair", label: "Repair", tone: "amber" },
  { value: "upgrade", label: "Upgrade", tone: "green" },
  { value: "issue", label: "Issue reported", tone: "red" },
  { value: "other", label: "Other", tone: "gray" },
];

export const chemicalStatuses: Option[] = [
  { value: "ordered", label: "Ordered", tone: "blue" },
  { value: "in_stock", label: "In stock", tone: "green" },
  { value: "low", label: "Running low", tone: "amber" },
  { value: "empty", label: "Empty", tone: "red" },
  { value: "disposed", label: "Disposed", tone: "gray" },
  { value: "forbidden", label: "Forbidden in the lab", tone: "red" },
];

/**
 * Chemicals with this status may not be brought into or used in the lab. They are listed in a separate
 * "Forbidden" section on the chemicals page. Give the reason in an extra field with this name.
 */
export const forbiddenStatus = "forbidden";
export const forbiddenReasonField = "Why forbidden";

/** Statuses that are not part of the lab's stock (hidden from the default list and the dashboard). */
export const nonStockChemicalStatuses = ["disposed", forbiddenStatus];

/** How often a chemical is used in the lab. */
export const chemicalUseFrequencies: Option[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "occasionally", label: "A few times a year" },
  { value: "once", label: "Once / single project" },
];

/** Suggestions only: any category can be typed in the form. */
export const chemicalCategories = [
  "UV resin",
  "Solvent",
  "Adhesive",
  "Print bed adhesive",
  "Soldering flux",
  "Threadlocker",
  "Gelling agent",
  "Acidifier",
  "Surfactant",
  "Inorganic powder",
  "Silicone",
  "Cleaning agent",
  "Lubricant",
  "Paint / coating",
  "Other",
];

export const filamentStatuses: Option[] = [
  { value: "ordered", label: "Ordered", tone: "blue" },
  { value: "in_stock", label: "In stock", tone: "green" },
  { value: "low", label: "Running low", tone: "amber" },
  { value: "used_up", label: "Used up", tone: "gray" },
];

/** Suggestions only: any material can be typed in the form. */
export const filamentMaterials = [
  "PLA",
  "PETG",
  "PCTG",
  "PET-GF15",
  "ABS",
  "ASA",
  "PC",
  "PA (nylon)",
  "PA-CF",
  "TPU 95A",
  "TPU 60A",
  "TPU (foaming)",
  "PVA",
  "BVOH",
  "HIPS",
  "PP",
];

/** Suggestions only. */
export const filamentDiameters = [1.75, 2.85];

/** Answers to "Is there any material left?" when taking something out of stock. */
export const materialLeftOptions: Option[] = [
  { value: "yes", label: "Yes, enough left", tone: "green" },
  { value: "low", label: "Yes, but running low", tone: "amber" },
  { value: "none", label: "No, it is used up", tone: "red" },
];

/** Units offered when taking filament out of stock ("spools" lowers the spool count). */
export const filamentWithdrawalUnits = ["spools", "g", "kg"];

/** Suggestions only. */
export const units =["mL", "L", "g", "kg", "pcs", "bottles", "cartridges"];

/** GHS hazard pictograms. */
export const hazards: { value: string; label: string; code: string }[] = [
  { value: "explosive", label: "Explosive", code: "GHS01" },
  { value: "flammable", label: "Flammable", code: "GHS02" },
  { value: "oxidizing", label: "Oxidizing", code: "GHS03" },
  { value: "compressed_gas", label: "Gas under pressure", code: "GHS04" },
  { value: "corrosive", label: "Corrosive", code: "GHS05" },
  { value: "toxic", label: "Acute toxicity", code: "GHS06" },
  { value: "irritant", label: "Irritant / harmful", code: "GHS07" },
  { value: "health_hazard", label: "Serious health hazard", code: "GHS08" },
  { value: "environment", label: "Environmental hazard", code: "GHS09" },
];

/** Dashboard warnings look this many days ahead. */
export const warnDays = {
  maintenance: 30,
  chemicalExpiry: 60,
  trainingExpiry: 30,
};

export function optionLabel(options: Option[], value: string | null | undefined) {
  if (!value) return "—";
  return options.find((o) => o.value === value)?.label ?? value;
}

export function optionTone(options: Option[], value: string | null | undefined): Tone {
  return options.find((o) => o.value === value)?.tone ?? "gray";
}
