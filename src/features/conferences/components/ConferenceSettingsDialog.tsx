'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileCode2, GraduationCap, Settings2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { cn } from '@/lib/cn';
import { canCreateConference } from '@/lib/permissions';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import { CUSTOM_TEMPLATE_ID, DEFAULT_TEMPLATE, LATEX_TEMPLATES } from '../templates';
import type { Conference } from '../types/conference.type';
import { conferenceErrorMessage } from '../utils/paper';
import { fieldLabelClass, Modal, parseEmails, textareaClass } from './Modal';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { useT } from '@/lib/i18n';

interface ConferenceSettingsDialogProps {
    /** Edits this conference; omitted = create a new one. */
    conference?: Conference;
    onClose: () => void;
    onSaved?: (conference: Conference) => void;
}

export function ConferenceSettingsDialog({ conference, onClose, onSaved }: ConferenceSettingsDialogProps) {
    const { t } = useT();
    const router = useRouter();
    const { basePath } = useConferenceWorkspace();
    const user = useAuthStore((state) => state.user);
    const canManage = canCreateConference(user);
    const isEdit = Boolean(conference);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [name, setName] = useState(conference?.name ?? '');
    const [deadline, setDeadline] = useState(conference?.deadline ?? '');
    const [maxPages, setMaxPages] = useState(conference?.maxPages ? String(conference.maxPages) : '');
    const [website, setWebsite] = useState(conference?.website ?? '');
    const [description, setDescription] = useState(conference?.description ?? '');
    const [emails, setEmails] = useState('');
    const [reviewerEmails, setReviewerEmails] = useState(conference?.reviewers.map(reviewer => reviewer.email).join('\n') ?? '');
    const [templateId, setTemplateId] = useState(conference?.templateId ?? DEFAULT_TEMPLATE.id);
    const [custom, setCustom] = useState(
        conference?.templateId === CUSTOM_TEMPLATE_ID
            ? { name: conference.templateName, content: conference.templateContent }
            : null
    );
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const importTemplate = async (file: File | undefined) => {
        if (!file) return;
        const content = await file.text();
        if (!/\\documentclass/.test(content)) {
            setError('The file has no \\documentclass. Choose the template’s main.tex file.');
            return;
        }
        setCustom({ name: file.name.replace(/\.tex$/i, ''), content });
        setTemplateId(CUSTOM_TEMPLATE_ID);
        setError(null);
    };

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!canManage) return;
        const preset = LATEX_TEMPLATES.find((template) => template.id === templateId);
        const template =
            templateId === CUSTOM_TEMPLATE_ID && custom
                ? { templateName: custom.name, templateContent: custom.content }
                : { templateName: preset?.name ?? '', templateContent: preset?.content ?? '' };
        const settings = {
            name,
            deadline: deadline || null,
            maxPages: maxPages ? Number(maxPages) : null,
            website,
            description,
            templateId,
            ...template,
        };

        setSubmitting(true);
        setError(null);
        try {
            const reviewers = parseEmails(reviewerEmails);
            if (!reviewers.length) throw new Error(t("Assign at least one lecturer."));
            if (conference) {
                await conferenceService.update(conference.id, settings);
                onSaved?.(await conferenceService.setReviewers(conference.id, reviewers));
                onClose();
            } else {
                const created = await conferenceService.create({ ...settings, memberEmails: parseEmails(emails), reviewerEmails: reviewers });
                router.push(`${basePath}/${created.id}`);
            }
        } catch (saveError) {
            setError(conferenceErrorMessage(saveError, t("Could not save the conference.")));
            setSubmitting(false);
        }
    };

    const templateOptions = [
        ...LATEX_TEMPLATES.map(({ id, name: label, description: hint }) => ({ id, label, hint })),
        ...(custom ? [{ id: CUSTOM_TEMPLATE_ID, label: custom.name, hint: t("Imported template") }] : []),
    ];

    if (!canManage) return null;

    return (
        <Modal
            title={isEdit ? t("Conference settings") : t("New conference")}
            subtitle={isEdit ? conference?.name : t("Set up the conference and assign the reviewing lecturers")}
            icon={
                isEdit ? (
                    <Settings2 className="size-[18px]" aria-hidden />
                ) : (
                    <GraduationCap className="size-[18px]" aria-hidden />
                )
            }
            onClose={onClose}
        >
            <form onSubmit={submit} className="flex flex-col gap-4">
                <Input
                    label={t("Conference name")}
                    required
                    autoFocus
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={t("e.g. RIVF 2026")}
                    maxLength={120}
                />

                <fieldset>
                    <legend className={fieldLabelClass}>{t("LaTeX template")}</legend>
                    <div className="mt-2 grid gap-2">
                        {templateOptions.map((option) => (
                            <label
                                key={option.id}
                                className={cn(
                                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all',
                                    templateId === option.id
                                        ? 'border-brand bg-brand-soft/50 ring-2 ring-brand-ring/20 shadow-xs'
                                        : 'border-line-strong hover:border-brand-line hover:bg-canvas-accent/40'
                                )}
                            >
                                <input
                                    type="radio"
                                    name="template"
                                    checked={templateId === option.id}
                                    onChange={() => setTemplateId(option.id)}
                                    className="mt-1 accent-[var(--color-brand)]"
                                />
                                <span className="min-w-0">
                                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                                        <FileCode2 className="size-3.5 text-ink-subtle" aria-hidden />
                                        {option.label}
                                    </span>
                                    <span className="block text-xs text-ink-muted">{t(option.hint)}</span>
                                </span>
                            </label>
                        ))}
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".tex,text/x-tex,text/plain"
                        className="hidden"
                        onChange={(event) => {
                            void importTemplate(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-brand hover:underline"
                    >
                        <Upload className="size-3.5" aria-hidden />{t("Import the conference’s .tex file")}</button>
                    <p className="mt-1 text-xs text-ink-subtle">{t("New group projects start from this template. Use {placeholder} to insert the paper title.", { placeholder: '{{TITLE}}' })}</p>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                        label={t("Submission deadline")}
                        type="date"
                        value={deadline}
                        onChange={(event) => setDeadline(event.target.value)}
                    />
                    <Input
                        label={t("Page limit")}
                        type="number"
                        min={1}
                        max={100}
                        value={maxPages}
                        onChange={(event) => setMaxPages(event.target.value)}
                        placeholder={t("No limit")}
                    />
                </div>
                <p className="-mt-2 text-xs text-ink-subtle">{t("Submissions are blocked after the deadline or when the PDF is longer than the page limit.")}</p>

                <Input
                    label={t("Website")}
                    type="url"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                    placeholder="https://…"
                />
                <label className="flex flex-col gap-1.5">
                    <span className={fieldLabelClass}>{t("Description / other requirements")}</span>
                    <textarea
                        rows={2}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder={t("E.g. double-blind: hide author names when submitting")}
                        className={textareaClass}
                    />
                </label>

                {!isEdit && (
                    <label className="flex flex-col gap-1.5">
                        <span className={fieldLabelClass}>{t("Student emails")}</span>
                        <textarea
                            rows={3}
                            value={emails}
                            onChange={(event) => setEmails(event.target.value)}
                            placeholder={'sv1@gm.uit.edu.vn\nsv2@gm.uit.edu.vn'}
                            className={textareaClass}
                        />
                        <span className="text-xs text-ink-subtle">{t("You can leave this empty and send invite links later. {itemCount} valid", { itemCount: parseEmails(emails).length })}{" "}{parseEmails(emails).length === 1 ? 'email' : 'emails'}.
                        </span>
                    </label>
                )}

                <label className="flex flex-col gap-1.5">
                    <span className={fieldLabelClass}>{t("Assigned lecturer emails")}</span>
                    <textarea rows={3} required value={reviewerEmails} onChange={event => setReviewerEmails(event.target.value)}
                        placeholder={'gv1@example.com\ngv2@example.com'} className={textareaClass} />
                    <span className="text-xs text-ink-subtle">{t("Every lecturer on the current list must approve the same PDF. Newly added lecturers continue the review; the votes of those still on the list are kept.")}</span>
                </label>

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />

                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>{t("Cancel")}</Button>
                    <Button type="submit" loading={submitting} disabled={!name.trim()}>
                        {isEdit ? t("Save settings") : t("Create conference")}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
