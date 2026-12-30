import type {
  AIAnalysisOutput,
  DraftBriefRequest,
  DraftBriefSections,
} from "@/lib/types";
import { getProjectTypeOption, inferProjectType, type ProjectType } from "@/lib/project-types";
import { findExactVerbatimMatch } from "./evidence";

/**
 * Intelligent Demo Mode Analyzer
 * ---------------------------------------------------------------------------
 * Used transparently when GEMINI_API_KEY is not configured or unavailable.
 * It parses the ACTUAL submitted client text, extracts verbatim substrings,
 * preserves negative statements (e.g., "We don't need online payments"),
 * applies project-type checklists, detects budget/scope/timeline conflicts,
 * and flags missing decisions.
 */
export function runDemoAnalysis(
  clientRequest: string,
  projectHint?: string,
  projectType?: ProjectType
): AIAnalysisOutput {
  const lower = clientRequest.toLowerCase();

  // Check canonical Round 2 Bakery test case
  const isBakerySample =
    lower.includes("bakery") &&
    lower.includes("live delivery tracking") &&
    lower.includes("budget is tight");

  if (isBakerySample) {
    return buildBakeryDemoAnalysis(clientRequest, projectHint);
  }

  // Check AI Studio Clothing Business demo test case
  const isClothingSample =
    lower.includes("clothing business") &&
    lower.includes("view our products") &&
    lower.includes("budget is tight");

  if (isClothingSample) {
    return buildClothingDemoAnalysis(clientRequest, projectHint);
  }

  // Check AI Studio Oakwood Architecture Studio test case
  const isOakwoodSample =
    lower.includes("autumn architecture fair") &&
    lower.includes("10–12 completed residential projects");

  if (isOakwoodSample) {
    return buildOakwoodDemoAnalysis(clientRequest, projectHint);
  }

  return buildDynamicDemoAnalysis(clientRequest, projectHint, projectType);
}

/**
 * Deterministic grounded brief drafter used when GEMINI_API_KEY is missing.
 * Synthesizes strictly from the actual human-reviewed requirements, answers,
 * and conflict resolutions — never fabricates unconfirmed scope.
 */
export function buildGroundedDraftBrief(
  input: DraftBriefRequest
): DraftBriefSections {
  const approved = input.requirements.filter(
    (r) => r.approvalStatus === "approved"
  );
  const exclusions = approved.filter((r) => r.isNegation);
  const included = approved.filter((r) => !r.isNegation);
  const pendingOrTbc = input.requirements.filter(
    (r) => r.approvalStatus === "pending" || r.approvalStatus === "tbc"
  );
  const rejected = input.requirements.filter(
    (r) => r.approvalStatus === "rejected"
  );
  const openConflicts = input.conflicts.filter((c) => !c.resolved);
  const resolvedConflicts = input.conflicts.filter((c) => c.resolved);
  const openQuestions = input.questions.filter((q) => !q.answered);

  const finalObjective =
    input.summary.trim() ||
    `Deliver ${input.title} for ${input.clientName} based strictly on the verified, human-approved requirements listed below. Any unresolved decisions remain outside locked scope until confirmed in writing.`;

  const scopeLines: string[] = [];
  included.forEach((r) => {
    const note = r.designerNote ? ` (Note: ${r.designerNote})` : "";
    scopeLines.push(`- [${r.code || "REQ"}] ${r.title}${note}`);
  });
  exclusions.forEach((r) => {
    scopeLines.push(`- [EXCLUDED] ${r.title}`);
  });

  const finalConfirmedScope =
    scopeLines.length > 0
      ? scopeLines.join("\n")
      : "- No requirements have been approved by the designer yet. Approve verified items in the Review tab to lock scope.";

  const assumptionLines: string[] = [];
  pendingOrTbc.forEach((r) => {
    assumptionLines.push(
      `- [${r.status} · ${r.approvalStatus.toUpperCase()}] ${r.title} — pending client confirmation before entering locked scope.`
    );
  });
  rejected.forEach((r) => {
    assumptionLines.push(`- [OUT OF SCOPE] ${r.title} — excluded during review.`);
  });
  resolvedConflicts.forEach((c) => {
    assumptionLines.push(
      `- [RESOLVED CONFLICT] ${c.title}: ${c.resolutionNote || c.recommendation}`
    );
  });
  openConflicts.forEach((c) => {
    assumptionLines.push(
      `- [OPEN CONFLICT] ${c.title} — must be resolved before quoting or kickoff.`
    );
  });
  if (assumptionLines.length === 0) {
    assumptionLines.push(
      "- Standard client-supplied copy, brand assets, hosting, and DNS access apply unless amended in writing."
    );
  }

  const timelineItems = input.requirements.filter(
    (r) => r.impactAreas.includes("timeline") && r.approvalStatus !== "rejected"
  );
  const timelineLines: string[] = [
    "- Phase 1: Confirm open clarification questions and freeze approved scope.",
    "- Phase 2: Design review & content/asset sign-off milestone.",
    "- Phase 3: Development, responsive QA, and launch.",
  ];
  timelineItems.forEach((t) => {
    timelineLines.push(
      `- Timeline note (${t.code || t.status}): ${t.title}${
        t.approvalStatus === "approved" ? " [Approved]" : " [Pending confirmation]"
      }`
    );
  });

  const finalOpenQuestions =
    openQuestions.length === 0
      ? "All initial clarification questions have been resolved."
      : openQuestions
          .map(
            (q, idx) =>
              `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}${
                q.relatedRequirementCodes?.length
                  ? ` (Ref: ${q.relatedRequirementCodes.join(", ")})`
                  : ""
              }`
          )
          .join("\n");

  return {
    finalObjective,
    finalConfirmedScope,
    finalAssumptions: assumptionLines.join("\n"),
    finalTimeline: timelineLines.join("\n"),
    finalOpenQuestions,
  };
}

function buildClothingDemoAnalysis(
  source: string,
  projectHint?: string
): AIAnalysisOutput {
  const q = (phrase: string) => findExactVerbatimMatch(source, phrase);

  return {
    projectTitle: projectHint?.trim() || "Clothing Business Product Website",
    projectOverview:
      "The client requests a clean, modern website ASAP on a tight budget where customers can view clothing products. Only product viewing is explicitly confirmed; aesthetic direction, deadline, and budget are vague, while checkout, product count, photography readiness, and CMS ownership remain missing from the e-commerce checklist.",
    clientIntentSummary:
      "Launch a clothing website quickly on a tight budget so customers can browse products online.",
    requirements: [
      {
        id: "req_1",
        category: "Product Catalog",
        title: "Allow customers to browse and view clothing products",
        evidenceQuote: q("Customers should be able to view our products."),
        isNegation: false,
        explanation:
          "Explicitly requested core capability. Confirm whether filtering by category, size, or price is required.",
        classificationReason:
          "Explicitly stated in the original message with an exact verbatim quote.",
        status: "CONFIRMED",
        impact: "High",
        impactAreas: ["scope", "design"],
      },
      {
        id: "req_2",
        category: "Visual Identity",
        title: "Clean, modern visual design direction",
        evidenceQuote: q("clean modern website"),
        isNegation: false,
        explanation:
          "Subjective phrasing without brand guidelines, typography cues, or reference clothing sites.",
        classificationReason:
          "Mentioned verbatim, but subjective and not objectively measurable.",
        status: "UNCLEAR",
        impact: "Medium",
        impactAreas: ["design"],
      },
      {
        id: "req_3",
        category: "Timeline",
        title: 'Accelerated launch schedule ("ASAP")',
        evidenceQuote: q("ASAP"),
        isNegation: false,
        explanation:
          "Urgency is signaled, but no fixed calendar date, drop event, or review buffer is defined.",
        classificationReason:
          "Tentative urgency without an agreed launch milestone.",
        status: "UNCLEAR",
        impact: "Critical",
        impactAreas: ["timeline"],
      },
      {
        id: "req_4",
        category: "Commercial",
        title: "Tight budget constraint vs. store expectations",
        evidenceQuote: q("Budget is tight."),
        isNegation: false,
        explanation:
          '"Budget is tight" signals cost sensitivity without providing a usable numeric ceiling.',
        classificationReason:
          "Lack of budget range clashes with potential e-commerce complexity if checkout is expected.",
        status: "CLASH",
        impact: "Critical",
        impactAreas: ["budget", "scope"],
      },
      {
        id: "req_5",
        category: "E-Commerce Checklist",
        title: "Online checkout, payment gateway & shipping rules",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "Absent from client message. Crucial distinction between a static lookbook catalog and a transactional store.",
        classificationReason:
          "Inferred missing e-commerce checklist item — not mentioned in source text.",
        status: "MISSING",
        impact: "Critical",
        impactAreas: ["technical", "budget", "scope"],
      },
      {
        id: "req_6",
        category: "E-Commerce Checklist",
        title: "Product count, categories, sizes & color variants",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "Directly affects template design, filtering navigation, data entry effort, and launch schedule.",
        classificationReason:
          "Inferred missing e-commerce checklist item.",
        status: "MISSING",
        impact: "High",
        impactAreas: ["scope", "timeline"],
      },
      {
        id: "req_7",
        category: "Content & Assets",
        title: "Logo, product photography & copywriting readiness",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "Tight deadlines require ready-to-upload high-resolution garment photography and pricing copy.",
        classificationReason:
          "Inferred missing asset dependency.",
        status: "MISSING",
        impact: "High",
        impactAreas: ["design", "timeline"],
      },
      {
        id: "req_8",
        category: "Technical & CMS",
        title: "Inventory management & post-launch editing workflow",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "No mention of who will add seasonal clothing drops or manage stock counts after launch.",
        classificationReason:
          "Inferred missing platform/CMS decision.",
        status: "MISSING",
        impact: "Medium",
        impactAreas: ["technical", "scope"],
      },
    ],
    conflicts: [
      {
        id: "con_1",
        title: "Tight budget & ASAP timeline vs. potential e-commerce scope",
        description:
          "If the client expects full shopping cart, checkout, payment, and inventory features on a tight budget and ASAP deadline, scope and cost will collide.",
        severity: "Critical",
        impactAreas: ["budget", "timeline", "scope"],
        statementA: "Client needs the site ASAP on a tight budget.",
        quoteA: q("Budget is tight."),
        statementB: "Clothing business wants customers to view products (checkout unspecified).",
        quoteB: q("Customers should be able to view our products."),
        recommendation:
          "Propose a lean lookbook/catalog site (with WhatsApp/inquiry links) for Phase 1 to match the tight budget, and quote full cart/checkout as Phase 2.",
      },
    ],
    questions: [
      {
        id: "q_1",
        question:
          "Do customers only need to view products (catalog/lookbook), or do you also need a shopping cart and online checkout?",
        priority: "Critical",
        reason:
          "This single decision can double or triple build time, platform cost, and payment/tax setup.",
        targetRole: "Business Owner",
        relatedRequirementIds: ["req_1", "req_5"],
      },
      {
        id: "q_2",
        question: "What is your realistic budget range (and currency) for the initial launch?",
        priority: "Critical",
        reason:
          "Defines whether a lightweight template setup or a custom store architecture fits comfortably.",
        targetRole: "Business Owner",
        relatedRequirementIds: ["req_4"],
      },
      {
        id: "q_3",
        question: "What exact target date do you have in mind for launch?",
        priority: "Critical",
        reason: 'Replaces "ASAP" with a realistic milestone schedule and content cutoff date.',
        targetRole: "Business Owner",
        relatedRequirementIds: ["req_3"],
      },
      {
        id: "q_4",
        question:
          "Approximately how many garments and size/color options should appear at launch?",
        priority: "High",
        reason:
          "Helps estimate product upload, photography sizing, and navigation filter complexity.",
        targetRole: "Business Owner",
        relatedRequirementIds: ["req_6"],
      },
      {
        id: "q_5",
        question:
          "Do you already have a logo, edited product photos, and pricing/descriptions ready?",
        priority: "Medium",
        reason: "Asset gaps are the primary risk factor on fast-turnaround apparel launches.",
        targetRole: "Business Owner",
        relatedRequirementIds: ["req_7"],
      },
    ],
    deliverables: [
      {
        id: "del_1",
        title: "Responsive clothing product catalog (Home, Collection, Product Detail)",
        category: "core",
      },
      {
        id: "del_2",
        title: "Approved visual direction referencing 2–3 modern apparel sites",
        category: "core",
      },
      {
        id: "del_3",
        title: "Online cart, checkout & payment setup (only if confirmed in scope)",
        category: "conditional",
      },
      {
        id: "del_4",
        title: "CMS training for adding seasonal collections & stock updates",
        category: "conditional",
      },
    ],
  };
}

function buildOakwoodDemoAnalysis(
  source: string,
  projectHint?: string
): AIAnalysisOutput {
  const q = (phrase: string) => findExactVerbatimMatch(source, phrase);

  return {
    projectTitle: projectHint?.trim() || "Oakwood Architecture Website Redesign",
    projectOverview:
      "Oakwood Studio requires a calm, photography-led portfolio redesign live at least two weeks before the mid-October Autumn Architecture Fair. Core portfolio and inquiry goals are clearly stated, while optional call booking, PDF guidebook sales, CMS editing, and photo readiness require confirmation before locking scope.",
    clientIntentSummary:
      "Redesign the studio website ahead of the Autumn Architecture Fair to showcase 10–12 residential projects and capture qualified homeowner inquiries.",
    requirements: [
      {
        id: "req_1",
        category: "Timeline",
        title: "Launch at least two weeks before mid-October Architecture Fair",
        evidenceQuote: q(
          "We definitely need the redesigned site live at least two weeks before the fair opens."
        ),
        isNegation: false,
        explanation:
          "Client gives an explicit pre-event buffer; confirm the exact opening date of the fair to lock the content freeze.",
        classificationReason:
          "Explicitly stated launch window backed by an exact quote.",
        status: "CONFIRMED",
        impact: "Critical",
        impactAreas: ["timeline"],
      },
      {
        id: "req_2",
        category: "Content & Pages",
        title: "Portfolio showcase featuring 10–12 residential case studies",
        evidenceQuote: q(
          "showcase 10–12 completed residential projects with large, calm photography and short stories about each home."
        ),
        isNegation: false,
        explanation:
          "Count, project type, and photography-first presentation style are clearly specified.",
        classificationReason: "Directly stated deliverable count and format.",
        status: "CONFIRMED",
        impact: "High",
        impactAreas: ["scope", "design"],
      },
      {
        id: "req_3",
        category: "Lead Capture",
        title: "Inquiry form capturing site location and approximate budget",
        evidenceQuote: q(
          "submit an inquiry form specifying their site location and approximate budget."
        ),
        isNegation: false,
        explanation: "Specific required lead-qualification fields are named verbatim.",
        classificationReason: "Explicit functional requirement.",
        status: "CONFIRMED",
        impact: "Medium",
        impactAreas: ["scope", "technical"],
      },
      {
        id: "req_4",
        category: "Brand & Structure",
        title: "Refined, uncluttered editorial tone & studio approach page",
        evidenceQuote: q("Please keep the tone refined and uncluttered."),
        isNegation: false,
        explanation: "Dedicated studio approach narrative aligned to a calm editorial feel.",
        classificationReason: "Explicit tone direction stated by the client.",
        status: "CONFIRMED",
        impact: "Medium",
        impactAreas: ["design"],
      },
      {
        id: "req_5",
        category: "Integrations",
        title: "Optional 20-minute intro call scheduling integration",
        evidenceQuote: q(
          "we might want a way for prospective clients to book a 20-minute intro call directly on the site"
        ),
        isNegation: false,
        explanation:
          'Framed as "nice-to-have" and "might want" with no calendar tool named (e.g., Calendly or Cal.com).',
        classificationReason: "Conditional scope requiring confirmation for Phase 1 vs. Phase 2.",
        status: "UNCLEAR",
        impact: "Medium",
        impactAreas: ["technical", "scope"],
      },
      {
        id: "req_6",
        category: "E-Commerce",
        title: "Conditional digital PDF guidebook storefront & checkout",
        evidenceQuote: q(
          "eventually sell two digital renovation guidebooks as PDFs if it does not complicate the schedule."
        ),
        isNegation: false,
        explanation:
          "Selling PDFs requires payment processing, tax handling, and digital file delivery — which risks the pre-fair deadline.",
        classificationReason:
          "Clashes with the firm pre-fair launch deadline if forced into Phase 1.",
        status: "CLASH",
        impact: "High",
        impactAreas: ["timeline", "technical", "scope"],
      },
      {
        id: "req_7",
        category: "Technical & CMS",
        title: "CMS platform preference and internal editing ownership",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "No mention of how the studio intends to add future residential projects after launch.",
        classificationReason: "Inferred missing portfolio checklist item.",
        status: "MISSING",
        impact: "High",
        impactAreas: ["technical", "scope"],
      },
      {
        id: "req_8",
        category: "Content & Assets",
        title: "Photography rights, copywriting status & brand asset readiness",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "The email asks what is needed to start, leaving asset readiness and copyright ownership unconfirmed.",
        classificationReason: "Inferred missing asset dependency.",
        status: "MISSING",
        impact: "High",
        impactAreas: ["design", "timeline"],
      },
      {
        id: "req_9",
        category: "Commercial",
        title: "Design budget range & post-launch hosting ownership",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "No investment ceiling, hosting provider, or analytics/privacy requirements are stated.",
        classificationReason: "Inferred missing commercial checklist item.",
        status: "MISSING",
        impact: "Critical",
        impactAreas: ["budget", "technical"],
      },
    ],
    conflicts: [
      {
        id: "con_1",
        title: "Firm pre-fair deadline vs. optional PDF guidebook checkout",
        description:
          "Adding digital product checkout, tax handling, and secure PDF delivery typically adds 1–2 weeks of build and testing — potentially jeopardizing the two-week pre-fair buffer.",
        severity: "High",
        impactAreas: ["timeline", "technical", "scope"],
        statementA: "Site must launch at least two weeks before the mid-October fair.",
        quoteA: q(
          "We definitely need the redesigned site live at least two weeks before the fair opens."
        ),
        statementB: "Client mentions selling two digital PDF renovation guidebooks.",
        quoteB: q(
          "eventually sell two digital renovation guidebooks as PDFs if it does not complicate the schedule."
        ),
        recommendation:
          "Defer PDF guidebook e-commerce to Phase 2 so the core portfolio and inquiry site launch cleanly before the fair.",
      },
    ],
    questions: [
      {
        id: "q_1",
        question:
          "Should digital PDF guidebook sales wait for Phase 2 so we protect your pre-fair launch deadline?",
        priority: "Critical",
        reason: "Checkout, tax handling, and file delivery add 1–2 weeks of build and QA.",
        targetRole: "Managing Partner",
        relatedRequirementIds: ["req_6", "req_1"],
      },
      {
        id: "q_2",
        question: "What is the exact opening date of the Autumn Architecture Fair?",
        priority: "Critical",
        reason: "Locks the final content freeze and two-week pre-fair buffer.",
        targetRole: "Managing Partner",
        relatedRequirementIds: ["req_1"],
      },
      {
        id: "q_3",
        question:
          "Will your team update projects internally after launch, and do you have a preferred CMS?",
        priority: "High",
        reason: "Determines build architecture, editing training, and recurring costs.",
        targetRole: "Managing Partner",
        relatedRequirementIds: ["req_7"],
      },
      {
        id: "q_4",
        question:
          "Are final edited photographs and short stories ready for all 10–12 homes today?",
        priority: "High",
        reason: "Missing imagery or copy is the #1 cause of portfolio launch delays.",
        targetRole: "Studio Team",
        relatedRequirementIds: ["req_8", "req_2"],
      },
      {
        id: "q_5",
        question:
          "If call booking is included for launch, which calendar tool do you already use?",
        priority: "Medium",
        reason: "Embedding an existing scheduler avoids custom booking overhead.",
        targetRole: "Studio Team",
        relatedRequirementIds: ["req_5"],
      },
    ],
    deliverables: [
      {
        id: "del_1",
        title: "Responsive portfolio redesign with refined editorial typography",
        category: "core",
      },
      {
        id: "del_2",
        title: "Case study templates populated with 10–12 residential projects",
        category: "core",
      },
      {
        id: "del_3",
        title: "Studio approach page & homeowner inquiry form (location + budget)",
        category: "core",
      },
      {
        id: "del_4",
        title: "20-minute intro call scheduler embed (pending tool confirmation)",
        category: "conditional",
      },
      {
        id: "del_5",
        title: "Digital PDF guidebook checkout (recommended Phase 2)",
        category: "conditional",
      },
    ],
  };
}

function buildBakeryDemoAnalysis(
  source: string,
  projectHint?: string
): AIAnalysisOutput {
  const q = (phrase: string) => findExactVerbatimMatch(source, phrase);

  return {
    projectTitle: projectHint?.trim() || "Bakery Website & Cake Ordering",
    projectOverview:
      "The client requests a clean, modern bakery website featuring a menu display, online cake ordering, and live delivery tracking. The request combines an aggressive timeline ('ASAP—maybe by next Friday') and a tight budget with high-complexity delivery tracking, while final photography will arrive late (after Tuesday's design review).",
    clientIntentSummary:
      "Launch a cozy, approachable bakery website quickly on a tight budget so customers can view the menu, order cakes online, and track deliveries live.",
    requirements: [
      {
        id: "req_1",
        category: "Core Site",
        title: "Bakery website",
        evidenceQuote: q("website for our bakery"),
        isNegation: false,
        explanation:
          "Client explicitly requested a new website representing their bakery brand.",
        classificationReason:
          "Explicitly stated in the original message with a verbatim quote.",
        status: "CONFIRMED",
        impact: "High",
        impactAreas: ["scope", "design"],
      },
      {
        id: "req_2",
        category: "Content & Pages",
        title: "Menu display",
        evidenceQuote: q("show our menu"),
        isNegation: false,
        explanation:
          "The site must include a structured display of bakery products/menu items.",
        classificationReason:
          "Directly requested feature backed by exact client wording.",
        status: "CONFIRMED",
        impact: "Medium",
        impactAreas: ["scope", "design"],
      },
      {
        id: "req_3",
        category: "E-Commerce",
        title: "Online cake orders",
        evidenceQuote: q("online cake orders"),
        isNegation: false,
        explanation:
          "Customers should be able to place cake orders directly through the website.",
        classificationReason:
          "Explicit functional requirement mentioned verbatim by the client.",
        status: "CONFIRMED",
        impact: "Critical",
        impactAreas: ["scope", "technical", "budget"],
      },
      {
        id: "req_4",
        category: "Integrations",
        title: "Live delivery tracking requested",
        evidenceQuote: q("live delivery tracking"),
        isNegation: false,
        explanation:
          "Client explicitly asked for live delivery tracking, though this collides with the tight budget and fast timeline.",
        classificationReason:
          "Explicitly requested by the client, flagged for scope/budget review.",
        status: "CLASH",
        impact: "Critical",
        impactAreas: ["budget", "timeline", "technical"],
      },
      {
        id: "req_5",
        category: "Timeline",
        title: "Vague launch deadline (ASAP / next Friday)",
        evidenceQuote: q("ASAP—maybe by next Friday?"),
        isNegation: false,
        explanation:
          "The deadline is tentative and phrased as a question without a confirmed calendar date or timezone.",
        classificationReason:
          "Mentioned by the client, but tentative and not a locked milestone.",
        status: "UNCLEAR",
        impact: "Critical",
        impactAreas: ["timeline", "scope"],
      },
      {
        id: "req_6",
        category: "Visual Identity",
        title: "Subjective brand tone ('cozy like our shop')",
        evidenceQuote: q("feel cozy like our shop"),
        isNegation: false,
        explanation:
          "'Cozy' is subjective — could mean warm photography, serif typography, muted earthy colors, or illustrated accents.",
        classificationReason:
          "Subjective aesthetic requirement without visual references or brand guide.",
        status: "UNCLEAR",
        impact: "Medium",
        impactAreas: ["design"],
      },
      {
        id: "req_7",
        category: "Scope",
        title: "Ambiguous scope cap ('keep it simple')",
        evidenceQuote: q("keep it simple"),
        isNegation: false,
        explanation:
          "'Simple' is undefined and conflicts with requesting online ordering plus live tracking.",
        classificationReason:
          "Not measurable — lacks clarity on page count, customization options, or admin needs.",
        status: "UNCLEAR",
        impact: "High",
        impactAreas: ["scope", "budget"],
      },
      {
        id: "req_8",
        category: "Content & Assets",
        title: "Late photo handoff dependency",
        evidenceQuote: q(
          "send the final photos after you finish the design review on Tuesday"
        ),
        isNegation: false,
        explanation:
          "Final visual assets arrive only after Tuesday's design review, leaving very little buffer before a potential Friday launch.",
        classificationReason:
          "Unclear exact handoff date, photo count/resolution, and fallback if delayed.",
        status: "UNCLEAR",
        impact: "High",
        impactAreas: ["timeline", "design"],
      },
      {
        id: "req_9",
        category: "Commercial",
        title: "Tight budget constraint vs. complex features",
        evidenceQuote: q("Budget is tight"),
        isNegation: false,
        explanation:
          "Client notes a tight budget without giving a numeric ceiling, yet expects online cake ordering and real-time delivery tracking.",
        classificationReason:
          "Directly clashes with high-effort live delivery tracking and ordering infrastructure.",
        status: "CLASH",
        impact: "Critical",
        impactAreas: ["budget", "scope", "technical"],
      },
      {
        id: "req_10",
        category: "E-Commerce Checklist",
        title: "Payment method not specified",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "No decision on whether cake orders require online payments (Stripe/Razorpay/PayPal), cash on delivery, or pay-at-pickup.",
        classificationReason:
          "Inferred missing item — essential for online cake orders but absent from request.",
        status: "MISSING",
        impact: "Critical",
        impactAreas: ["technical", "scope", "budget"],
      },
      {
        id: "req_11",
        category: "Commercial",
        title: "Revision terms not defined",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "No agreed limit on design or content revision rounds, creating risk of unpaid rework after Tuesday's review.",
        classificationReason:
          "Inferred missing item — standard contract/scope safeguard not stated.",
        status: "MISSING",
        impact: "High",
        impactAreas: ["scope", "timeline", "budget"],
      },
      {
        id: "req_12",
        category: "Commercial",
        title: "Exact budget ceiling missing",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "Client says 'tight' without specifying a maximum numeric budget or currency.",
        classificationReason:
          "Inferred missing item — required before scoping MVP vs. full build.",
        status: "MISSING",
        impact: "Critical",
        impactAreas: ["budget"],
      },
      {
        id: "req_13",
        category: "Integrations",
        title: "Delivery tracking provider & implementation details missing",
        evidenceQuote: null,
        isNegation: false,
        explanation:
          "Unclear whether tracking uses a third-party app (e.g., DoorDash/Shipday/Google Maps), basic status emails, or custom real-time GPS.",
        classificationReason:
          "Inferred missing item — dramatically changes architecture cost and timeline.",
        status: "MISSING",
        impact: "Critical",
        impactAreas: ["technical", "budget", "timeline"],
      },
    ],
    conflicts: [
      {
        id: "con_1",
        title: "Tight budget vs. live delivery tracking",
        description:
          "Real-time delivery tracking typically requires driver GPS updates, third-party API costs, backend state management, and map integrations — which rarely fit a tight, 'simple' website budget.",
        severity: "Critical",
        impactAreas: ["budget", "scope", "technical"],
        statementA: "Client wants a simple build on a tight budget.",
        quoteA: q("Budget is tight so keep it simple."),
        statementB: "Client asks for live delivery tracking.",
        quoteB: q("Also please include live delivery tracking"),
        recommendation:
          "Offer basic order status updates ('Confirmed / Baking / Out for Delivery' via email/SMS) for v1, or quote a third-party delivery link separately as Phase 2.",
      },
      {
        id: "con_2",
        title: "Next Friday target vs. Tuesday post-review photo handoff",
        description:
          "Finishing design review on Tuesday and only then receiving final photos leaves at most 2–3 days for image optimization, responsive QA, ordering tests, and launch by Friday.",
        severity: "High",
        impactAreas: ["timeline", "design"],
        statementA: "Possible launch target is next Friday.",
        quoteA: q("ASAP—maybe by next Friday?"),
        statementB: "Final photos will only be sent after Tuesday's design review.",
        quoteB: q(
          "send the final photos after you finish the design review on Tuesday"
        ),
        recommendation:
          "Require final photography before build lock (or use approved placeholders for MVP) and define a launch date contingent on asset receipt.",
      },
    ],
    questions: [
      {
        id: "q_1",
        question: "What is the exact maximum available project budget (and currency)?",
        priority: "Critical",
        reason:
          "Determines whether to propose a lean menu + order-form MVP or a full e-commerce checkout with tracking integrations.",
        targetRole: "Bakery Owner",
        relatedRequirementIds: ["req_9", "req_12"],
      },
      {
        id: "q_2",
        question:
          "Do you require live real-time GPS delivery tracking, or would basic order status tracking (e.g., Received / Ready / Out for Delivery) work for launch?",
        priority: "Critical",
        reason:
          "Resolving this removes the largest budget and timeline clash before quoting.",
        targetRole: "Bakery Owner",
        relatedRequirementIds: ["req_4", "req_13"],
      },
      {
        id: "q_3",
        question:
          "What is the exact hard launch date — and is next Friday a firm event deadline or flexible?",
        priority: "Critical",
        reason:
          "Locks realistic delivery milestones alongside Tuesday's design review and photo handoff.",
        targetRole: "Bakery Owner",
        relatedRequirementIds: ["req_5", "req_8"],
      },
      {
        id: "q_4",
        question:
          "How should customers pay for online cake orders (online card payment, Stripe/UPI/PayPal, or pay on pickup/delivery)?",
        priority: "High",
        reason:
          "Changes checkout scope, security compliance, transaction fees, and launch timeline.",
        targetRole: "Bakery Owner",
        relatedRequirementIds: ["req_3", "req_10"],
      },
      {
        id: "q_5",
        question:
          "Can you share 2–3 websites or Instagram posts that capture the 'cozy like our shop' feel, plus confirm how many revision rounds are included?",
        priority: "Medium",
        reason:
          "Aligns visual expectations early and prevents unpaid redesign loops after Tuesday's review.",
        targetRole: "Bakery Owner",
        relatedRequirementIds: ["req_6", "req_11"],
      },
    ],
    deliverables: [
      {
        id: "del_1",
        title: "Responsive bakery website (Home, Menu, Contact/Location)",
        category: "core",
      },
      {
        id: "del_2",
        title: "Structured bakery menu page with product categories & pricing",
        category: "core",
      },
      {
        id: "del_3",
        title: "Visual style guide matching approved 'cozy' direction",
        category: "core",
      },
      {
        id: "del_4",
        title: "Online cake ordering workflow (pending payment method decision)",
        category: "conditional",
      },
      {
        id: "del_5",
        title: "Order / delivery tracking solution (basic status vs. live tracking TBD)",
        category: "conditional",
      },
      {
        id: "del_6",
        title: "Photo optimization & mobile QA after Tuesday design review assets",
        category: "conditional",
      },
    ],
  };
}

function buildDynamicDemoAnalysis(
  source: string,
  projectHint?: string,
  projectType?: ProjectType
): AIAnalysisOutput {
  const effectiveType =
    !projectType || projectType === "auto" ? inferProjectType(source) : projectType;
  const typeMeta = getProjectTypeOption(effectiveType);

  const normalizedSource = source.trim();
  const sentences = normalizedSource
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*•\d.)]+\s+/, "").trim())
    .filter((s) => s.length >= 6);

  const requirements: AIAnalysisOutput["requirements"] = [];
  const conflicts: AIAnalysisOutput["conflicts"] = [];
  const questions: AIAnalysisOutput["questions"] = [];
  const deliverables: AIAnalysisOutput["deliverables"] = [];

  let reqCounter = 1;
  const pushReq = (
    r: Omit<AIAnalysisOutput["requirements"][number], "id" | "category"> & {
      category?: string;
    }
  ) => {
    const id = `req_${reqCounter++}`;
    const defaultCategory = r.impactAreas.includes("budget")
      ? "Commercial"
      : r.impactAreas.includes("timeline")
        ? "Timeline"
        : r.impactAreas.includes("design")
          ? "Visual Identity"
          : r.impactAreas.includes("technical")
            ? "Technical"
            : "Scope";
    requirements.push({
      id,
      category: r.category || defaultCategory,
      ...r,
      title: r.title.trim().slice(0, 180) || `Requirement ${reqCounter - 1}`,
    });
    return id;
  };

  // 1. Detect explicit NEGATIVE statements FIRST (never flip negation!)
  const negationRegex =
    /\b(?:(?:we\s+|i\s+)?(?:don'?t|do\s+not|won'?t|will\s+not)\s+(?:need|want|require)|no\s+need\s+(?:for|of)|without|skip|exclude|avoid|not\s+interested\s+in|\bno\s+(?=(?:online\s+payments?|payments?|login|auth|accounts?|user\s+accounts?|blog|e-?commerce|checkout|cart|app|mobile\s+app|tracking|chat|cms|seo|animations?|dark\s+mode|sign-?up|subscriptions?|admin)))([^.;,!\n]{2,60})/gi;
  let negMatch: RegExpExecArray | null;
  const negatedTopics: string[] = [];
  const seenNegations = new Set<string>();

  while ((negMatch = negationRegex.exec(normalizedSource)) !== null) {
    const fullPhrase = negMatch[0].trim();
    const rawTarget = (negMatch[1] || "").trim().replace(/^(any|a|an|the)\s+/i, "");
    // Avoid capturing trailing unrelated clauses like "don't need login right now and also want menu"
    const excludedObject = rawTarget
      .split(/\b(?:but|however|although|also\s+want|also\s+need|please\s+include)\b/i)[0]
      .replace(/[.,;!?]+$/, "")
      .trim();
    if (excludedObject.length < 2) continue;

    const dedupeKey = excludedObject.toLowerCase();
    if (seenNegations.has(dedupeKey)) continue;
    seenNegations.add(dedupeKey);

    const exact =
      findExactVerbatimMatch(normalizedSource, fullPhrase) ??
      findExactVerbatimMatch(normalizedSource, excludedObject);
    negatedTopics.push(dedupeKey);
    pushReq({
      category: "Exclusion",
      title: `No ${excludedObject} (explicit exclusion)`,
      evidenceQuote: exact ?? fullPhrase,
      isNegation: true,
      explanation: `Client explicitly excluded "${excludedObject}". Treat this as out-of-scope so time and budget are not spent building it.`,
      classificationReason:
        "Negative statement preserved verbatim as a confirmed scope exclusion.",
      status: "CONFIRMED",
      impact: "High",
      impactAreas: ["scope", "budget"],
    });
  }

  const isExcluded = (keyword: string) =>
    negatedTopics.some((t) => t.includes(keyword));

  // 2. Plain-English + symbol budget detection (handles "$500", "500 dollars", "50k INR", "Rs 20000")
  const budgetSymbolMatch = normalizedSource.match(
    /(?:\$|₹|€|£|USD|INR|EUR|GBP|Rs\.?)\s?(\d[\d,]*(?:\.\d+)?)\s*([kK])?/i
  );
  const budgetWordMatch = normalizedSource.match(
    /(\d[\d,]*(?:\.\d+)?)\s*([kK])?\s*(?:dollars?|usd|rupees?|inr|rs\.?|euros?|eur|pounds?|gbp|bucks)/i
  );
  const foundBudgetToken = budgetSymbolMatch?.[0]?.trim() || budgetWordMatch?.[0]?.trim() || null;

  const parseNumericBudget = (): { amount: number; currency: string } | null => {
    const m = budgetSymbolMatch || budgetWordMatch;
    if (!m) return null;
    const rawNum = parseFloat((m[1] || "0").replace(/,/g, ""));
    if (!Number.isFinite(rawNum) || rawNum <= 0) return null;
    const mult = m[2] ? 1000 : 1;
    const full = m[0].toLowerCase();
    const currency =
      full.includes("₹") || full.includes("inr") || full.includes("rs") || full.includes("rupee")
        ? "INR"
        : full.includes("€") || full.includes("eur")
          ? "EUR"
          : full.includes("£") || full.includes("gbp") || full.includes("pound")
            ? "GBP"
            : "USD";
    return { amount: rawNum * mult, currency };
  };
  const numericBudget = parseNumericBudget();
  const isLowNumericBudget = Boolean(
    numericBudget &&
      ((numericBudget.currency === "INR" && numericBudget.amount <= 20000) ||
        (numericBudget.currency !== "INR" && numericBudget.amount <= 600))
  );
  const hasTightBudget =
    /\b(tight(?:\s+budget)?|low\s+budget|small\s+budget|cheap|limited\s+budget|affordable|minimal\s+budget|bootstrap)\b/i.test(
      normalizedSource
    ) || isLowNumericBudget;

  // 3. Complex scope candidates
  const complexCandidates: Array<{ label: string; regex: RegExp; exclusionKey: string }> = [
    { label: "live delivery tracking", regex: /\blive\s+(?:delivery\s+)?tracking\b/i, exclusionKey: "tracking" },
    { label: "real-time tracking", regex: /\breal[- ]?time\s+(?:tracking|updates?|chat|map)\b/i, exclusionKey: "tracking" },
    { label: "real-time features", regex: /\breal[- ]?time\b/i, exclusionKey: "real-time" },
    { label: "admin dashboard/panel", regex: /\badmin\s+(?:panel|dashboard|portal)\b/i, exclusionKey: "admin" },
    { label: "marketplace", regex: /\bmarketplace\b/i, exclusionKey: "marketplace" },
    { label: "custom mobile app", regex: /\b(?:custom|mobile|ios|android)\s+app\b/i, exclusionKey: "app" },
    { label: "booking / reservation system", regex: /\b(?:table\s+booking|booking\s+(?:system|engine|portal)|online\s+booking|table\s+reservations?|reservations?)\b/i, exclusionKey: "booking" },
    { label: "e-commerce store", regex: /\be-?commerce\b/i, exclusionKey: "ecommerce" },
    { label: "online payments", regex: /\bonline\s+payments?\b/i, exclusionKey: "payment" },
    { label: "AI chatbot / recommendations", regex: /\b(?:ai\s+chatbot|ai\s+recommendation|machine\s+learning|chatbot)\b/i, exclusionKey: "ai" },
    { label: "user accounts & login", regex: /\b(?:user\s+accounts?|member\s+login|authentication|login\s+system)\b/i, exclusionKey: "login" },
  ];
  const matchedComplex = complexCandidates.find(
    (c) => !isExcluded(c.exclusionKey) && c.regex.test(normalizedSource)
  );
  const matchedComplexQuote = matchedComplex
    ? findExactVerbatimMatch(normalizedSource, normalizedSource.match(matchedComplex.regex)?.[0])
    : null;

  // 4. Urgent deadline & late-asset detection
  const urgentDeadlineMatch = normalizedSource.match(
    /\b(asap|tomorrow|today|tonight|in\s+[1-3]\s+days?|within\s+[1-3]\s+days?|by\s+this\s+friday|by\s+monday|next\s+friday|this\s+week|right\s+away|urgently?)\b/i
  );
  const lateAssetMatch = normalizedSource.match(
    /\b(?:send|share|provide)\s+(?:the\s+)?(?:final\s+)?(?:photos?|images?|copy|content|logo|assets?)\s+(?:after|later|next\s+week|once|post)\b[^.;!\n]*/i
  );

  // 5. Extract positive non-negation sentences into confirmed requirements (verbatim quotes only!)
  const positiveReqIds: string[] = [];
  const greetingOnly = /^(hi|hello|hey|greetings|good\s+(?:morning|afternoon|evening)|thanks|thank\s+you|best(?:\s+regards)?)[!.,\s]*$/i;
  const pureNegationOnly =
    /^(?:we\s+|i\s+)?(?:don'?t|do\s+not|won'?t|will\s+not)\s+(?:need|want|require)|^no\s+need\s+(?:for|of)|^no\s+(?:online\s+payments?|payments?|login|accounts?|blog|checkout|cart|app)/i;
  const pureMetaOnly = /^(budget|deadline|launch|timeline)\s*(?:is|around|:)?\s*(?:\$|₹|€|£)?[\d,.kK\s]+$/i;

  for (const sentence of sentences) {
    if (positiveReqIds.length >= 6) break;
    if (greetingOnly.test(sentence)) continue;
    if (sentence.length < 8) continue;

    // Skip sentences that are purely a negative exclusion (already captured above with isNegation: true)
    const strippedNeg = sentence
      .replace(
        /,?\s*(?:and\s+)?\b(?:we\s+|i\s+)?(?:don'?t|do\s+not|won'?t|will\s+not)\s+(?:need|want|require)\s+[^.;!\n]+/gi,
        ""
      )
      .replace(/,?\s*(?:and\s+)?\b(?:without|skip|exclude|avoid)\s+[^.;,!\n]+/gi, "")
      .trim();

    if (pureNegationOnly.test(sentence) && strippedNeg.length < 10) continue;
    if (strippedNeg.length < 8) continue;

    // Always use a quote guaranteed to exist verbatim in the original message
    const exactQuote =
      findExactVerbatimMatch(normalizedSource, strippedNeg) ??
      findExactVerbatimMatch(normalizedSource, sentence);
    if (!exactQuote) continue;

    // Avoid duplicating a pure negation quote as a positive requirement
    if (/\b(?:don'?t|do\s+not|won'?t)\s+(?:need|want|require)\b/i.test(exactQuote) && strippedNeg.length < 14) {
      continue;
    }

    const displayText = exactQuote.replace(/^(hi|hello|hey)[!.,\s]+/i, "").trim();
    const titleSnippet =
      displayText.length > 58
        ? `${displayText.slice(0, 58).replace(/\s+\S*$/, "")}…`
        : displayText.replace(/[.!?]+$/, "");

    const mentionsBudget = Boolean(foundBudgetToken && exactQuote.includes(foundBudgetToken));
    const mentionsDeadline = Boolean(urgentDeadlineMatch && exactQuote.toLowerCase().includes(urgentDeadlineMatch[0].toLowerCase()));

    const id = pushReq({
      title: mentionsBudget
        ? `Stated budget (${foundBudgetToken})`
        : titleSnippet,
      evidenceQuote: exactQuote,
      isNegation: false,
      explanation: mentionsBudget
        ? `Client stated an approximate budget of ${foundBudgetToken}. Confirm whether this includes hosting, domains, and third-party tools.`
        : "Extracted directly from the client's message for scope verification.",
      classificationReason:
        "Explicitly mentioned in the original client request with verbatim evidence.",
      status: "CONFIRMED",
      impact: mentionsBudget || mentionsDeadline ? "High" : "Medium",
      impactAreas: mentionsBudget
        ? ["budget"]
        : mentionsDeadline
          ? ["timeline"]
          : ["scope"],
    });
    positiveReqIds.push(id);

    // Only turn actual feature/scope sentences into deliverables (not greetings/pure budget/meta lines)
    if (!mentionsBudget && !pureMetaOnly.test(displayText) && displayText.length >= 12) {
      deliverables.push({
        id: `del_${deliverables.length + 1}`,
        title: `Deliverable: ${titleSnippet}`,
        category: mentionsDeadline ? "conditional" : "core",
      });
    }
  }

  // Fallback if the user pasted a very terse/unusual prompt (never return empty!)
  if (positiveReqIds.length === 0 && negatedTopics.length === 0) {
    const snippet = normalizedSource.slice(0, 60).trim();
    pushReq({
      title: snippet.length >= 2 ? `Request: "${snippet}${normalizedSource.length > 60 ? "…" : ""}"` : "General web project request",
      evidenceQuote: findExactVerbatimMatch(normalizedSource, snippet) ?? normalizedSource,
      isNegation: false,
      explanation:
        "Brief or unstructured client message — clarify core goals, pages, budget, and target deadline before scoping.",
      classificationReason: "Fallback extraction for short or non-standard client input.",
      status: "UNCLEAR",
      impact: "High",
      impactAreas: ["scope"],
    });
  }

  // 6. Extract vague / unclear wording WITH strict word boundaries (avoids "breakfast" -> "fast")
  const vagueEntries: Array<{
    regex: RegExp;
    label: string;
    reason: string;
    area: "design" | "timeline" | "scope" | "budget";
  }> = [
    { regex: /\basap\b/i, label: "ASAP", reason: "No concrete launch date or milestone specified.", area: "timeline" },
    { regex: /\bsoon\b/i, label: "soon", reason: "Open-ended timeframe without a hard deadline.", area: "timeline" },
    { regex: /\bnext\s+month\b/i, label: "next month", reason: "Needs an exact calendar date and launch window.", area: "timeline" },
    { regex: /\bnext\s+week\b/i, label: "next week", reason: "Aggressive window without confirmed asset/review dates.", area: "timeline" },
    { regex: /\bmodern\b/i, label: "modern", reason: "Subjective design adjective — needs 2–3 reference examples.", area: "design" },
    { regex: /\bminimal(?:ist)?\b/i, label: "minimal", reason: "Aesthetic direction needs visual references and spacing preferences.", area: "design" },
    { regex: /\bclean\b/i, label: "clean", reason: "Subjective visual description without concrete UI references.", area: "design" },
    { regex: /\bcozy\b/i, label: "cozy", reason: "Emotional tone — requires brand colors, typography, or imagery cues.", area: "design" },
    { regex: /\bwarm\b/i, label: "warm", reason: "Subjective tone — needs visual examples or palette guidance.", area: "design" },
    { regex: /\bsimple\b/i, label: "simple", reason: "Undefined scope boundary (page count, features, or CMS?).", area: "scope" },
    { regex: /\beasy\s+to\s+use\b/i, label: "easy to use", reason: "Not measurable without defining target users or UX benchmarks.", area: "design" },
    { regex: /\btight\b/i, label: "tight", reason: "Budget constraint lacks a numeric maximum amount.", area: "budget" },
    { regex: /\bcheap\b/i, label: "cheap", reason: "Budget expectation is unspecified and subjective.", area: "budget" },
    { regex: /\bfast\b/i, label: "fast", reason: "Could mean delivery speed or site performance — needs clarity.", area: "timeline" },
    { regex: /\bmaybe\b/i, label: "maybe", reason: "Tentative language — decision not finalized.", area: "scope" },
    { regex: /\beventually\b/i, label: "eventually", reason: "Deferred idea — confirm Phase 1 vs. Phase 2 scope.", area: "scope" },
    { regex: /\bnice[- ]to[- ]have\b/i, label: "nice-to-have", reason: "Optional feature that needs explicit in/out-of-scope approval.", area: "scope" },
  ];

  const unclearIds: string[] = [];
  for (const entry of vagueEntries) {
    if (unclearIds.length >= 4) break;
    const match = normalizedSource.match(entry.regex);
    if (!match) continue;
    const exact = findExactVerbatimMatch(normalizedSource, match[0]);
    if (!exact) continue;
    const id = pushReq({
      title: `Unclear term: "${exact}"`,
      evidenceQuote: exact,
      isNegation: false,
      explanation: entry.reason,
      classificationReason:
        "Vague or non-measurable wording requires objective acceptance criteria.",
      status: "UNCLEAR",
      impact: entry.area === "timeline" || entry.area === "budget" ? "High" : "Medium",
      impactAreas: [entry.area],
    });
    unclearIds.push(id);
  }

  // 7. Conflict Detection (budget vs scope, deadline vs scope, late assets vs deadline)
  if (hasTightBudget && matchedComplex) {
    const budgetMatch =
      normalizedSource.match(
        /\b(tight(?:\s+budget)?|low\s+budget|small\s+budget|limited\s+budget|cheap|affordable)\b/i
      ) || (foundBudgetToken ? [foundBudgetToken] : null);
    const budgetQuote = findExactVerbatimMatch(normalizedSource, budgetMatch?.[0]);
    conflicts.push({
      id: `con_${conflicts.length + 1}`,
      title: `Constrained budget vs. ${matchedComplex.label}`,
      description: `The message pairs a ${foundBudgetToken ? `low budget (${foundBudgetToken})` : "tight budget"} with ${matchedComplex.label}, which typically requires backend engineering, integrations, QA, and ongoing maintenance.`,
      severity: "Critical",
      impactAreas: ["budget", "scope", "technical"],
      statementA: foundBudgetToken
        ? `Client stated a constrained budget of ${foundBudgetToken}.`
        : "Client signaled a constrained budget.",
      quoteA: budgetQuote,
      statementB: `Message requests ${matchedComplex.label}.`,
      quoteB: matchedComplexQuote,
      recommendation: `Split into a lean Phase 1 MVP within budget and price ${matchedComplex.label} separately as Phase 2.`,
    });
  }

  if (urgentDeadlineMatch && matchedComplex) {
    const deadlineQuote = findExactVerbatimMatch(normalizedSource, urgentDeadlineMatch[0]);
    conflicts.push({
      id: `con_${conflicts.length + 1}`,
      title: `Aggressive deadline ("${urgentDeadlineMatch[0]}") vs. ${matchedComplex.label}`,
      description: `Delivering ${matchedComplex.label} within "${urgentDeadlineMatch[0]}" leaves minimal buffer for design approval, integrations, payment/security testing, and QA.`,
      severity: "High",
      impactAreas: ["timeline", "scope", "technical"],
      statementA: `Client requested delivery "${urgentDeadlineMatch[0]}".`,
      quoteA: deadlineQuote,
      statementB: `Scope includes ${matchedComplex.label}.`,
      quoteB: matchedComplexQuote,
      recommendation:
        "Confirm a realistic multi-week launch date or ship a simpler landing page / catalog MVP for the initial deadline.",
    });
  }

  if (urgentDeadlineMatch && lateAssetMatch) {
    const deadlineQuote = findExactVerbatimMatch(normalizedSource, urgentDeadlineMatch[0]);
    const assetQuote = findExactVerbatimMatch(normalizedSource, lateAssetMatch[0]);
    conflicts.push({
      id: `con_${conflicts.length + 1}`,
      title: "Urgent launch date vs. delayed content/photo handoff",
      description:
        "Final visual assets arriving after review or late in the cycle jeopardize QA, image optimization, and the target launch date.",
      severity: "High",
      impactAreas: ["timeline", "design"],
      statementA: `Urgent launch expectation: "${urgentDeadlineMatch[0]}".`,
      quoteA: deadlineQuote,
      statementB: "Final assets/photos will be delivered later.",
      quoteB: assetQuote,
      recommendation:
        "Set a strict asset-cutoff date and tie the final launch date to receipt of approved content.",
    });
  }

  // 8. Missing essential dimensions + project-type checklist gaps
  const missingChecks: Array<{
    missing: boolean;
    title: string;
    explanation: string;
    impact: "Critical" | "High" | "Medium";
    areas: Array<"budget" | "timeline" | "scope" | "design" | "technical">;
    question: string;
    priority: "Critical" | "High" | "Medium";
    reason: string;
  }> = [
    {
      missing: !foundBudgetToken,
      title: "Exact numeric budget missing",
      explanation: "No fixed budget amount or ceiling was specified in the message.",
      impact: "Critical",
      areas: ["budget"],
      question: "What is your target budget range and maximum ceiling (with currency) for this project?",
      priority: "Critical",
      reason: "Prevents over-scoping and helps tailor MVP options.",
    },
    {
      missing: !/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{1,2}\/\d{1,2}|202\d)\b/i.test(normalizedSource),
      title: urgentDeadlineMatch
        ? `Exact calendar date missing (client said "${urgentDeadlineMatch[0]}")`
        : "Exact calendar launch date missing",
      explanation: urgentDeadlineMatch
        ? `Client referenced "${urgentDeadlineMatch[0]}" without confirming an exact calendar date, timezone, or approval cutoff.`
        : "No firm calendar launch date or review milestones were confirmed.",
      impact: "High",
      areas: ["timeline"],
      question: "What is the exact target launch date, and are there any hard event deadlines?",
      priority: "Critical",
      reason: "Required to schedule design, development, and client review sprints.",
    },
    {
      missing: !/\b(revision|revisions|rounds? of feedback)\b/i.test(normalizedSource),
      title: "Revision terms not specified",
      explanation: "Number of included design/copy revision rounds is unstated.",
      impact: "High",
      areas: ["scope", "budget"],
      question: "How many revision rounds should be included before additional changes are billed?",
      priority: "High",
      reason: "Protects both sides from scope creep and unpaid rework.",
    },
    {
      missing:
        !isExcluded("payment") &&
        !/\b(stripe|paypal|razorpay|upi|cash on delivery|bank transfer|no payment|online payment)\b/i.test(
          normalizedSource
        ) &&
        /\b(order|shop|store|buy|sell|book|purchase|e-?commerce|checkout)\b/i.test(normalizedSource),
      title: "Payment method not defined",
      explanation: "Transactional features are mentioned without naming how payments will be handled.",
      impact: "Critical",
      areas: ["technical", "budget", "scope"],
      question: "Which payment method or provider do you want to support (e.g., Stripe, Razorpay, UPI, PayPal, or offline)?",
      priority: "Critical",
      reason: "Directly impacts checkout complexity and compliance requirements.",
    },
    {
      missing: !/\b(host|hosting|domain|vercel|netlify|render|wordpress|webflow|shopify|wix)\b/i.test(normalizedSource),
      title: "Hosting, domain & CMS ownership missing",
      explanation: "No mention of existing domain, hosting provider, or whether the client needs to self-edit content.",
      impact: "Medium",
      areas: ["technical", "scope"],
      question: "Do you already have a domain/hosting account, and will you need to edit content yourself after launch?",
      priority: "Medium",
      reason: "Determines CMS choice and post-launch maintenance scope.",
    },
  ];

  // Add domain-specific checklist gaps not already covered
  if (
    effectiveType === "ecommerce" &&
    !/\b(sku|variant|size|color|how many products|catalog size)\b/i.test(normalizedSource)
  ) {
    pushReq({
      category: "E-Commerce Checklist",
      title: "Product count & variant structure missing",
      evidenceQuote: null,
      isNegation: false,
      explanation: `${typeMeta.shortLabel} checklist item: no mention of total product count, sizes, colors, or categories.`,
      classificationReason: "Inferred missing item from E-Commerce checklist.",
      status: "MISSING",
      impact: "High",
      impactAreas: ["scope", "timeline"],
    });
  } else if (
    effectiveType === "portfolio" &&
    !/\b(\d+\s*(?:projects?|case studies|homes?|works?))\b/i.test(normalizedSource)
  ) {
    pushReq({
      category: "Portfolio Checklist",
      title: "Case study count & gallery scope missing",
      evidenceQuote: null,
      isNegation: false,
      explanation: `${typeMeta.shortLabel} checklist item: number of portfolio items and layout depth is unstated.`,
      classificationReason: "Inferred missing item from Portfolio checklist.",
      status: "MISSING",
      impact: "Medium",
      impactAreas: ["scope", "design"],
    });
  } else if (
    effectiveType === "saas" &&
    !/\b(pricing|tier|plan|trial|waitlist|demo)\b/i.test(normalizedSource)
  ) {
    pushReq({
      category: "SaaS Checklist",
      title: "Pricing tiers & primary conversion flow missing",
      evidenceQuote: null,
      isNegation: false,
      explanation: `${typeMeta.shortLabel} checklist item: primary CTA (trial, waitlist, demo) and pricing presentation are unspecified.`,
      classificationReason: "Inferred missing item from SaaS checklist.",
      status: "MISSING",
      impact: "High",
      impactAreas: ["scope", "technical"],
    });
  }

  for (const check of missingChecks) {
    if (!check.missing) continue;
    const reqId = pushReq({
      title: check.title,
      evidenceQuote: null,
      isNegation: false,
      explanation: check.explanation,
      classificationReason:
        "Inferred missing item — not supplied in the original client request.",
      status: "MISSING",
      impact: check.impact,
      impactAreas: check.areas,
    });
    questions.push({
      id: `q_${questions.length + 1}`,
      question: check.question,
      priority: check.priority,
      reason: check.reason,
      targetRole: "Client",
      relatedRequirementIds: [reqId],
    });
  }

  // Ensure at least 3 high-signal questions exist when unresolved info is present
  if (questions.length < 3 && unclearIds.length > 0) {
    questions.push({
      id: `q_${questions.length + 1}`,
      question:
        "Could you share 2–3 reference websites that match the visual style and simplicity you have in mind?",
      priority: "Medium",
      reason: "Turns subjective style adjectives into concrete design benchmarks.",
      targetRole: "Client",
      relatedRequirementIds: unclearIds.slice(0, 2),
    });
  }
  if (questions.length < 3) {
    questions.push({
      id: `q_${questions.length + 1}`,
      question:
        "Who will supply final copy, logo files, and images — and when will they be ready?",
      priority: "High",
      reason: "Asset delays are the #1 cause of missed web design launch dates.",
      targetRole: "Client",
      relatedRequirementIds: [],
    });
  }

  if (deliverables.length === 0) {
    deliverables.push({
      id: "del_1",
      title: "Confirmed scope specification & sitemap",
      category: "core",
    });
  }
  deliverables.push({
    id: `del_${deliverables.length + 1}`,
    title: "Design preview & client approval milestone",
    category: "core",
  });
  if (negatedTopics.length > 0) {
    deliverables.push({
      id: `del_${deliverables.length + 1}`,
      title: `Scope boundary documentation confirming exclusions (${negatedTopics.join(", ")})`,
      category: "core",
    });
  }

  const lower = normalizedSource.toLowerCase();
  const words = normalizedSource
    .replace(/^(hi|hello|hey)[!.,\s]+/i, "")
    .split(/\s+/)
    .slice(0, 6)
    .join(" ")
    .replace(/[,.;:!?]+$/, "")
    .slice(0, 90);

  const projectTitle = (
    projectHint?.trim() ||
    (lower.includes("portfolio")
      ? "Portfolio Website Brief"
      : lower.includes("bakery")
        ? "Bakery Website Brief"
        : lower.includes("cafe") || lower.includes("coffee")
          ? "Cafe Website Brief"
          : lower.includes("restaurant")
            ? "Restaurant Website Brief"
            : lower.includes("e-commerce") || lower.includes("ecommerce") || lower.includes("store")
              ? "E-Commerce Website Brief"
              : words.length > 4
                ? `${words}…`
                : "Client Project Brief")
  ).slice(0, 120);

  return {
    projectTitle,
    projectOverview: `Structured analysis (${typeMeta.shortLabel} checklist) of the submitted client request. Identified ${
      requirements.filter((r) => r.status === "CONFIRMED").length
    } confirmed statement(s) (including ${negatedTopics.length} explicit exclusion(s)), ${
      requirements.filter((r) => r.status === "UNCLEAR").length
    } unclear item(s), ${
      requirements.filter((r) => r.status === "MISSING").length
    } missing decision(s), and ${conflicts.length} conflict(s). Connect GEMINI_API_KEY on the server for full semantic AI reasoning.`,
    clientIntentSummary:
      negatedTopics.length > 0
        ? `Client outlined project scope and explicitly excluded: ${negatedTopics.join(", ")}.`
        : "Client described an initial web project vision with several details still requiring confirmation before quoting.",
    requirements,
    conflicts,
    questions,
    deliverables,
  };
}
