export type ProjectType = "auto" | "ecommerce" | "portfolio" | "business" | "saas";
export type SourceType = "email" | "message" | "notes";

export interface ProjectTypeOption {
  id: ProjectType;
  label: string;
  shortLabel: string;
  description: string;
  checklist: string[];
}

export const PROJECT_TYPES: ProjectTypeOption[] = [
  {
    id: "auto",
    label: "Auto-Detect Project Type",
    shortLabel: "Auto",
    description: "Let BriefReady infer the project domain and core scope gaps.",
    checklist: [
      "Primary business goal & target audience",
      "Core pages, features & explicit exclusions",
      "Exact budget ceiling & payment/billing terms",
      "Hard launch deadline & revision rounds",
      "Brand assets, content ownership & hosting/CMS",
    ],
  },
  {
    id: "ecommerce",
    label: "E-Commerce / Product Store",
    shortLabel: "E-Commerce",
    description: "Clothing stores, bakeries, digital goods, catalogs, and checkout.",
    checklist: [
      "Product count & variant structure (sizes, colors, SKUs)",
      "Catalog-only browsing vs. online cart & checkout",
      "Payment processor, shipping zones & tax rules",
      "Inventory management & return policy pages",
      "Product photography readiness & copy ownership",
    ],
  },
  {
    id: "portfolio",
    label: "Portfolio / Studio Site",
    shortLabel: "Portfolio",
    description: "Architects, photographers, creatives, and boutique studios.",
    checklist: [
      "Number of case studies and gallery layout expectations",
      "Lead inquiry fields or call scheduling integration",
      "CMS editing workflow for adding future projects",
      "Image resolution, copyright & copywriting readiness",
      "Launch milestone & domain/hosting ownership",
    ],
  },
  {
    id: "business",
    label: "Business / Service Website",
    shortLabel: "Service Site",
    description: "Consultancies, agencies, clinics, and local businesses.",
    checklist: [
      "Core service pages & target audience definition",
      "Primary conversion action (form, quote, phone, booking)",
      "SEO baseline, local listings & analytics/privacy setup",
      "Brand guidelines, photography & team bios",
      "Ongoing maintenance & content update ownership",
    ],
  },
  {
    id: "saas",
    label: "SaaS / Product Marketing",
    shortLabel: "SaaS Site",
    description: "Software launches, landing pages, pricing, and documentation.",
    checklist: [
      "Core positioning, target persona & primary CTA goal",
      "Pricing tiers & comparison matrix requirements",
      "Product screenshots, interactive demos or motion scope",
      "CRM, waitlist, or trial sign-up integration",
      "Analytics events, cookie consent & accessibility target",
    ],
  },
];

export const SOURCE_TYPE_OPTIONS: Array<{ id: SourceType; label: string }> = [
  { id: "email", label: "Email" },
  { id: "message", label: "Chat / WhatsApp" },
  { id: "notes", label: "Discovery Notes" },
];

export function getProjectTypeOption(type: ProjectType | undefined): ProjectTypeOption {
  return PROJECT_TYPES.find((p) => p.id === type) ?? PROJECT_TYPES[0];
}

export function inferProjectType(source: string): Exclude<ProjectType, "auto"> {
  // Strip negated clauses so "we don't need online payments" never forces ecommerce
  const positiveText = source
    .replace(
      /\b(?:we\s+|i\s+)?(?:don'?t|do\s+not|won'?t|will\s+not)\s+(?:need|want|require)\s+[^.;!\n]+/gi,
      " "
    )
    .replace(/\b(?:no\s+need\s+for|without|skip|exclude)\s+[^.;,!\n]+/gi, " ")
    .toLowerCase();

  // Cafes/restaurants focused on menu + table booking are local service sites unless ordering/checkout is requested
  if (
    /\b(cafe|coffee\s+shop|restaurant|bistro|diner|clinic|salon|agency|consultancy)\b/i.test(
      positiveText
    ) &&
    !/\b(cart|checkout|e-?commerce|sku|shipping|online\s+(?:food\s+)?orders?|delivery\s+tracking)\b/i.test(
      positiveText
    )
  ) {
    return "business";
  }
  if (
    /\b(shop|store|clothing|apparel|bakery|cake|checkout|e-?commerce|cart|sku|product(?:s)?|shipping|delivery|online\s+orders?)\b/i.test(
      positiveText
    )
  ) {
    return "ecommerce";
  }
  if (
    /\b(portfolio|architecture|studio|case stud(?:y|ies)|photographer|creative|gallery|residential)\b/i.test(
      positiveText
    )
  ) {
    return "portfolio";
  }
  if (
    /\b(saas|software|pricing tier|waitlist|trial|crm|landing page|startup|dashboard|api|product launch)\b/i.test(
      positiveText
    )
  ) {
    return "saas";
  }
  return "business";
}
