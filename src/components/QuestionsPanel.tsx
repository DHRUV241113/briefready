"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Mail,
  MessageSquarePlus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  buildQuestionsEmail,
  copyToClipboard,
  formatQuestionsForCopy,
} from "@/lib/export";
import type { ClientQuestion, QuestionPriority } from "@/lib/types";
import { cn, generateId } from "@/lib/utils";
import { ImpactBadge } from "./StatusBadge";
import { useToast } from "./ToastProvider";

interface QuestionsPanelProps {
  questions: ClientQuestion[];
  projectTitle?: string;
  clientName?: string;
  onJumpToRequirementCode?: (code: string) => void;
  onChange: (next: ClientQuestion[]) => void;
}

export function QuestionsPanel({
  questions,
  projectTitle = "Project Brief",
  clientName = "Client",
  onJumpToRequirementCode,
  onChange,
}: QuestionsPanelProps) {
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftQ, setDraftQ] = useState("");
  const [draftPriority, setDraftPriority] = useState<QuestionPriority>("High");
  const [draftAnswer, setDraftAnswer] = useState("");
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionPriority, setNewQuestionPriority] =
    useState<QuestionPriority>("High");
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyAll = async () => {
    const ok = await copyToClipboard(formatQuestionsForCopy(questions));
    if (ok) {
      setCopiedAll(true);
      showToast("Client questions copied", {
        description: "Formatted and ready to paste into WhatsApp or chat.",
      });
      setTimeout(() => setCopiedAll(false), 1800);
    }
  };

  const handleCopyEmail = async () => {
    const ok = await copyToClipboard(
      buildQuestionsEmail(projectTitle, clientName, questions)
    );
    if (ok) {
      setCopiedEmail(true);
      showToast("Client clarification email copied", {
        description: "Includes subject line, greeting, and open questions.",
      });
      setTimeout(() => setCopiedEmail(false), 1800);
    }
  };

  const handleCopyOne = async (text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) showToast("Question copied");
  };

  const startEdit = (q: ClientQuestion) => {
    setEditingId(q.id);
    setDraftQ(q.question);
    setDraftPriority(q.priority);
    setDraftAnswer(q.answerText);
  };

  const saveEdit = (id: string) => {
    if (!draftQ.trim()) return;
    onChange(
      questions.map((q) =>
        q.id === id
          ? {
              ...q,
              question: draftQ.trim(),
              priority: draftPriority,
              answerText: draftAnswer.trim(),
              answered: Boolean(draftAnswer.trim()),
            }
          : q
      )
    );
    setEditingId(null);
    showToast("Question updated");
  };

  const addQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    const item: ClientQuestion = {
      id: generateId("q"),
      question: newQuestionText.trim(),
      priority: newQuestionPriority,
      reason: "Added manually by designer during review.",
      targetRole: "Client",
      relatedRequirementIds: [],
      relatedRequirementCodes: [],
      answered: false,
      answerText: "",
    };
    const rank: Record<QuestionPriority, number> = {
      Critical: 0,
      High: 1,
      Medium: 2,
    };
    onChange(
      [...questions, item].sort((a, b) => rank[a.priority] - rank[b.priority])
    );
    setNewQuestionText("");
    showToast("Question added");
  };

  const openCount = questions.filter((q) => !q.answered).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">
            Prioritized Client Questions ({openCount} open / {questions.length}{" "}
            total)
          </h3>
          <p className="text-xs text-slate-400">
            Ranked by scope, budget, and launch-date risk. Copy as a quick list
            or full client email.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyEmail}
            disabled={questions.length === 0}
            className="btn-secondary py-2 text-xs"
          >
            {copiedEmail ? (
              <>
                <Check className="h-3.5 w-3.5 text-teal-400" /> Email Copied
              </>
            ) : (
              <>
                <Mail className="h-3.5 w-3.5 text-teal-400" /> Copy Email Draft
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={questions.length === 0}
            className="btn-primary py-2 text-xs"
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied Questions
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Questions
              </>
            )}
          </button>
        </div>
      </div>

      {/* Question List */}
      <div className="space-y-3">
        {questions.map((q, index) => {
          const isEditing = editingId === q.id;

          return (
            <div
              key={q.id}
              className={cn(
                "rounded-xl border p-4 transition-all",
                q.answered
                  ? "border-emerald-500/30 bg-emerald-500/5"
                  : "border-slate-800 bg-navy-900/80"
              )}
            >
              {isEditing ? (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draftQ}
                      onChange={(e) => setDraftQ(e.target.value)}
                      className="input-field flex-1 py-2 text-sm"
                    />
                    <select
                      value={draftPriority}
                      onChange={(e) =>
                        setDraftPriority(e.target.value as QuestionPriority)
                      }
                      className="input-field w-28 py-2 text-xs"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={draftAnswer}
                    onChange={(e) => setDraftAnswer(e.target.value)}
                    placeholder="Record client's answer once received (marks question answered)..."
                    className="input-field py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="btn-ghost py-1.5 text-xs"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(q.id)}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <Save className="h-3.5 w-3.5" /> Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-teal-400">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <ImpactBadge level={q.priority} />
                      {q.relatedRequirementCodes?.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => onJumpToRequirementCode?.(code)}
                          className="rounded border border-slate-700 bg-navy-950 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-300 hover:border-teal-400/50"
                          title={`Inspect requirement ${code}`}
                        >
                          Ref {code}
                        </button>
                      ))}
                      {q.answered && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Answered
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        Ask: {q.targetRole}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mt-2 text-sm font-medium",
                        q.answered ? "text-slate-300 line-through" : "text-white"
                      )}
                    >
                      {q.question}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      <strong className="text-slate-300">Why it matters:</strong>{" "}
                      {q.reason}
                    </p>
                    {q.answerText && (
                      <div className="mt-2 rounded-lg border border-emerald-500/25 bg-navy-950/70 px-3 py-2 text-xs text-emerald-200">
                        <strong>Client Answer:</strong> {q.answerText}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyOne(q.question)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="Copy question"
                      aria-label="Copy question"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(q)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="Edit or log answer"
                      aria-label="Edit question"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(questions.filter((item) => item.id !== q.id))
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Delete question"
                      aria-label="Delete question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add new question */}
      <form
        onSubmit={addQuestion}
        className="surface-panel flex flex-col gap-2.5 p-3.5 sm:flex-row"
      >
        <input
          type="text"
          value={newQuestionText}
          onChange={(e) => setNewQuestionText(e.target.value)}
          placeholder="Add a custom clarification question for the client..."
          className="input-field flex-1 py-2 text-xs"
        />
        <select
          value={newQuestionPriority}
          onChange={(e) =>
            setNewQuestionPriority(e.target.value as QuestionPriority)
          }
          className="input-field w-full py-2 text-xs sm:w-28"
        >
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
        </select>
        <button type="submit" className="btn-secondary shrink-0 py-2 text-xs">
          <MessageSquarePlus className="h-3.5 w-3.5" /> Add Question
        </button>
      </form>
    </div>
  );
}
