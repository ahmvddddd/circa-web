// src/components/groups/CreateGroupDialog.tsx
"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, ChevronDown, ChevronUp, X } from "lucide-react";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";
import { CreateGroupPayload, groupsService } from "@/lib/services/groupService";

interface CreateGroupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

const RULE_TEMPLATES: Array<{ value: string; label: string }> = [
  { value: "two_officer", label: "Two Officer Approval (Default)" },
  { value: "majority", label: "Majority Approval" },
  { value: "unanimous", label: "Unanimous Approval" },
];

export default function CreateGroupDialog({
  isOpen,
  onClose,
  onSuccess,
}: CreateGroupDialogProps) {
  const router = useRouter();
  const { isInitialized, isAuthenticated, initializationError } = useAuth();

  const [groupName, setGroupName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [ruleTemplate, setRuleTemplate] = useState<string>("two_officer");
  const [isRuleDropdownOpen, setIsRuleDropdownOpen] = useState<boolean>(false);
  const [approvalsRequired, setApprovalsRequired] = useState<string>("2");
  const [approvalsCap, setApprovalsCap] = useState<string>("3");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const submitSeqRef = useRef<number>(0);
  const ruleDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGroupName("");
      setDescription("");
      setRuleTemplate("two_officer");
      setIsRuleDropdownOpen(false);
      setApprovalsRequired("2");
      setApprovalsCap("3");
      setFormError(null);
      setSubmitting(false);
    } else {
      setIsRuleDropdownOpen(false);
      submitSeqRef.current++;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isRuleDropdownOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        ruleDropdownRef.current &&
        !ruleDropdownRef.current.contains(event.target as Node)
      ) {
        setIsRuleDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isRuleDropdownOpen]);

  const stepApprovalsRequired = (delta: number) => {
    const current = Number(approvalsRequired);
    const base = Number.isFinite(current) && approvalsRequired !== "" ? current : 2;
    const next = Math.min(2, Math.max(1, Math.trunc(base) + delta));
    setApprovalsRequired(String(next));
  };

  const stepApprovalsCap = (delta: number) => {
    const current = Number(approvalsCap);
    const base = Number.isFinite(current) && approvalsCap !== "" ? current : 3;
    const next = Math.min(3, Math.max(1, Math.trunc(base) + delta));
    setApprovalsCap(String(next));
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (submitting || !isInitialized) return;

      if (!isAuthenticated || initializationError) {
        onClose();
        router.push("/login?next=/groups");
        return;
      }

      const trimmedName = groupName.trim();
      const trimmedDescription = description.trim();
      const trimmedTemplate = ruleTemplate.trim() || "two_officer";
      const parsedRequired = Number(approvalsRequired);
      const parsedCap = Number(approvalsCap);

      if (!trimmedName) {
        setFormError("Group name is required.");
        return;
      }

      if (!trimmedDescription) {
        setFormError("Group description is required.");
        return;
      }

      if (
        !Number.isInteger(parsedRequired) ||
        parsedRequired < 1 ||
        parsedRequired > 2
      ) {
        setFormError("Approvals required must be a whole number between 1 and 2.");
        return;
      }

      if (
        !Number.isInteger(parsedCap) ||
        parsedCap < parsedRequired ||
        parsedCap > 3
      ) {
        setFormError(
          `Approvals cap must be a whole number between ${parsedRequired} and 3.`
        );
        return;
      }

      const payload: CreateGroupPayload = {
        groupName: trimmedName,
        description: trimmedDescription,
        rule_template: trimmedTemplate,
        approvals_required: parsedRequired,
        approvals_cap: parsedCap,
      };

      const currentSeq = ++submitSeqRef.current;
      setSubmitting(true);
      setFormError(null);

      try {
        await groupsService.createGroup(payload);

        if (currentSeq !== submitSeqRef.current) return;

        await onSuccess();
        if (currentSeq !== submitSeqRef.current) return;

        onClose();
      } catch (err: unknown) {
        if (currentSeq !== submitSeqRef.current) return;
        if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

        if (err instanceof ApiError) {
          if (err.status === 401) {
            onClose();
            router.push("/login?next=/groups");
            return;
          }
          setFormError(err.message || "Failed to create group.");
          return;
        }

        setFormError("An unexpected error occurred while creating the group.");
      } finally {
        if (currentSeq === submitSeqRef.current) {
          setSubmitting(false);
        }
      }
    },
    [
      submitting,
      isInitialized,
      isAuthenticated,
      initializationError,
      groupName,
      description,
      ruleTemplate,
      approvalsRequired,
      approvalsCap,
      onSuccess,
      onClose,
      router,
    ]
  );

  if (!isOpen) return null;

  const selectedTemplate =
    RULE_TEMPLATES.find((tpl) => tpl.value === ruleTemplate) ?? RULE_TEMPLATES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background overflow-hidden shadow-lg">
        {/* Header */}
        <div className="border-b border-border bg-muted/40 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              New Group
            </p>
            <h2
              id="create-group-dialog-title"
              className="text-sm font-bold text-foreground"
            >
              Create a Group
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-4 py-4 space-y-3.5">
          <div>
            <label
              htmlFor="group-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Group Name
            </label>
            <input
              id="group-name"
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g., Alumni Set 2015"
              disabled={submitting}
              className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label
              htmlFor="group-description"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Description
            </label>
            <textarea
              id="group-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the purpose of this group..."
              disabled={submitting}
              className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div ref={ruleDropdownRef} className="relative">
            <label
              htmlFor="group-rule-template"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Rule Template
            </label>
            <button
              id="group-rule-template"
              type="button"
              role="combobox"
              aria-expanded={isRuleDropdownOpen}
              aria-haspopup="listbox"
              disabled={submitting}
              onClick={() => setIsRuleDropdownOpen((prev) => !prev)}
              className="w-full h-9 rounded-lg border border-border bg-muted/40 pl-3 pr-3.5 text-xs text-foreground flex items-center justify-between focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            >
              <span className="truncate">{selectedTemplate.label}</span>
              <span className="pr-1 flex items-center text-muted-foreground">
                <ChevronDown
                  size={14}
                  className={clsx(
                    "transition-transform",
                    isRuleDropdownOpen && "rotate-180"
                  )}
                />
              </span>
            </button>

            {isRuleDropdownOpen && (
              <div
                role="listbox"
                aria-labelledby="group-rule-template"
                className="absolute left-0 right-0 z-20 mt-1 rounded-lg border border-border bg-background py-1 shadow-lg"
              >
                {RULE_TEMPLATES.map((tpl) => {
                  const isSelected = tpl.value === ruleTemplate;
                  return (
                    <button
                      key={tpl.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setRuleTemplate(tpl.value);
                        setIsRuleDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-foreground hover:bg-muted/60 flex items-center justify-between"
                    >
                      <span>{tpl.label}</span>
                      {isSelected && (
                        <Check size={14} className="text-foreground shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="approvals-required"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                Approvals Required
              </label>
              <div className="relative flex items-center">
                <input
                  id="approvals-required"
                  type="number"
                  min={1}
                  max={2}
                  step={1}
                  value={approvalsRequired}
                  onChange={(e) => setApprovalsRequired(e.target.value)}
                  disabled={submitting}
                  className="w-full h-9 rounded-lg border border-border bg-muted/40 pl-3 pr-7 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <div className="absolute right-1 flex flex-col">
                  <button
                    type="button"
                    aria-label="Increase approvals required"
                    disabled={submitting || Number(approvalsRequired) >= 2}
                    onClick={() => stepApprovalsRequired(1)}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    <ChevronUp size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Decrease approvals required"
                    disabled={submitting || Number(approvalsRequired) <= 1}
                    onClick={() => stepApprovalsRequired(-1)}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    <ChevronDown size={12} />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="approvals-cap"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                Approvals Cap
              </label>
              <div className="relative flex items-center">
                <input
                  id="approvals-cap"
                  type="number"
                  min={1}
                  max={3}
                  step={1}
                  value={approvalsCap}
                  onChange={(e) => setApprovalsCap(e.target.value)}
                  disabled={submitting}
                  className="w-full h-9 rounded-lg border border-border bg-muted/40 pl-3 pr-7 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <div className="absolute right-1 flex flex-col">
                  <button
                    type="button"
                    aria-label="Increase approvals cap"
                    disabled={submitting || Number(approvalsCap) >= 3}
                    onClick={() => stepApprovalsCap(1)}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    <ChevronUp size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Decrease approvals cap"
                    disabled={submitting || Number(approvalsCap) <= 1}
                    onClick={() => stepApprovalsCap(-1)}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    <ChevronDown size={12} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {formError && (
            <div className="rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {formError}
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-8 px-3 rounded-md border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className={clsx(
                "h-8 px-3 rounded-md text-xs font-semibold transition-opacity",
                submitting
                  ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              )}
            >
              {submitting ? "Creating..." : "Create Group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}