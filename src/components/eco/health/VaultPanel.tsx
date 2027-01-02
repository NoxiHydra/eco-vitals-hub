import { Link } from "@tanstack/react-router";
import {
  ExternalLink,
  FileText,
  FolderLock,
  Image as ImageIcon,
  Loader2,
  Lock,
  Trash2,
  Upload,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth/provider";
import { useHealth } from "@/lib/eco/health/provider";
import {
  ALLOWED_DOCUMENT_MIME,
  DOCUMENT_ACCEPT,
  DOCUMENT_CATEGORIES,
  MAX_DOCUMENT_BYTES,
  documentCategoryLabel,
  formatBytes,
  formatIsoDate,
  todayIso,
  type DocumentCategory,
  type HealthDocument,
} from "@/lib/eco/health/types";

function DocumentItem({
  doc,
  onRemove,
  onOpen,
}: {
  doc: HealthDocument;
  onRemove: (doc: HealthDocument) => Promise<boolean>;
  onOpen: (doc: HealthDocument) => Promise<{ url: string } | { error: string }>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingLink, setLoadingLink] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const isImage = doc.mimeType.startsWith("image/");
  const Icon = isImage ? ImageIcon : FileText;

  async function handleOpen() {
    setLoadingLink(true);
    const result = await onOpen(doc);
    setLoadingLink(false);
    if ("url" in result) setLink(result.url);
    else toast.error(result.error);
  }

  async function handleDelete() {
    setBusy(true);
    const ok = await onRemove(doc);
    setBusy(false);
    if (ok) toast.success("Document removed from your vault.");
    else toast.error("Couldn't remove that document.");
  }

  return (
    <li className="glass-tile p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-muted text-foreground">
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{doc.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {documentCategoryLabel(doc.category)} · {formatIsoDate(doc.documentDate)} ·{" "}
              {formatBytes(doc.sizeBytes)}
            </p>
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link mt-2 text-sm"
              >
                Open file <ExternalLink size={14} aria-hidden />
              </a>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleOpen()}
            disabled={loadingLink}
          >
            {loadingLink ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
            {link ? "New link" : "Get link"}
          </Button>
          {confirming ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                Keep
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => void handleDelete()}
                disabled={busy}
              >
                {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                Delete
              </Button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Delete document ${doc.title}`}
              className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export function VaultPanel() {
  const { user } = useAuth();
  const { documents, uploadDocument, removeDocument, openDocument } = useHealth();
  const today = todayIso();

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("lab_report");
  const [documentDate, setDocumentDate] = useState(today);
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  function chooseFile(next: File | null) {
    setFile(next);
    setFileError(null);
    if (!next) return;
    if (!ALLOWED_DOCUMENT_MIME[next.type]) {
      setFileError("Unsupported file type. Use PDF, PNG, JPG, WEBP, HEIC or HEIF.");
      return;
    }
    if (next.size > MAX_DOCUMENT_BYTES) {
      setFileError("That file is larger than 15 MB.");
      return;
    }
    if (!title.trim()) {
      setTitle(next.name.replace(/\.[^.]+$/, "").slice(0, 160));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setFileError("Choose a file to upload first.");
      return;
    }
    if (!title.trim()) {
      toast.error("Give the document a short title.");
      return;
    }
    if (!documentDate) {
      toast.error("Choose the date on the document.");
      return;
    }
    setUploading(true);
    const result = await uploadDocument({ file, title, category, documentDate });
    setUploading(false);
    if (result.ok) {
      toast.success("Document added to your private vault.");
      setFile(null);
      setTitle("");
      setDocumentDate(today);
      setFileError(null);
      const input = document.getElementById("vault-file") as HTMLInputElement | null;
      if (input) input.value = "";
    } else {
      toast.error(result.error);
    }
  }

  if (!user) {
    return (
      <section aria-labelledby="vault-heading" className="glass-panel relative p-6 sm:p-8">
        <div className="relative max-w-xl">
          <span className="grid size-12 place-items-center rounded-2xl bg-muted text-foreground">
            <FolderLock className="size-5" aria-hidden />
          </span>
          <h2 id="vault-heading" className="mt-4 font-display text-2xl font-medium tracking-tight">
            Private document vault
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Keep prescriptions, lab reports, medical letters and scan images in one private place.
            Because files are sensitive, the vault lives only behind your account — nothing is
            stored on this device.
          </p>
          <Button asChild size="lg" className="mt-5">
            <Link to="/login">
              <Lock className="size-4" aria-hidden />
              Sign in to open your vault
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="vault-heading"
      className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
    >
      <form onSubmit={handleSubmit} className="glass-panel relative h-fit p-5 sm:p-6" noValidate>
        <div className="relative">
          <h2 id="vault-heading" className="font-display text-2xl font-medium tracking-tight">
            Document vault
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Upload a prescription, lab report, medical letter or scan image. Only you can open the
            files, and links expire after five minutes.
          </p>

          <div className="mt-5 flex flex-col gap-2">
            <Label htmlFor="vault-file">File</Label>
            <Input
              id="vault-file"
              type="file"
              accept={DOCUMENT_ACCEPT}
              onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
              className="cursor-pointer file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-primary file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground"
            />
            {fileError ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {fileError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                PDF or image (PNG, JPG, WEBP, HEIC, HEIF) · up to 15 MB
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Label htmlFor="vault-title">Title</Label>
            <Input
              id="vault-title"
              maxLength={160}
              placeholder="e.g. Blood test — March 2027"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="vault-category">Type</Label>
              <Select
                value={category}
                onValueChange={(value) => setCategory(value as DocumentCategory)}
              >
                <SelectTrigger id="vault-category" aria-label="Document type">
                  <SelectValue placeholder="Choose a type" />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_CATEGORIES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="vault-date">Document date</Label>
              <Input
                id="vault-date"
                type="date"
                value={documentDate}
                onChange={(event) => setDocumentDate(event.target.value)}
                required
              />
            </div>
          </div>

          <div className="mt-5">
            <Button type="submit" size="lg" disabled={uploading}>
              {uploading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="size-4" aria-hidden />
              )}
              Upload to vault
            </Button>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Files are stored encrypted at rest in a private bucket. They are never included in your
            health report — the report only lists what is on file.
          </p>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <div className="glass-panel relative p-5 sm:p-6">
          <div className="relative flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-medium tracking-tight">On file</h3>
            <span className="text-xs text-muted-foreground">
              {documents.length === 0
                ? "Empty vault"
                : `${documents.length} document${documents.length === 1 ? "" : "s"}`}
            </span>
          </div>
          {documents.length === 0 ? (
            <p className="relative mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
              <FolderLock className="mt-0.5 size-4 shrink-0" aria-hidden />
              Your vault is empty. Uploads appear here with their date and type, ready for your next
              appointment.
            </p>
          ) : (
            <ul className="relative mt-4 flex flex-col gap-2.5">
              {documents.map((doc) => (
                <DocumentItem
                  key={doc.id}
                  doc={doc}
                  onRemove={removeDocument}
                  onOpen={openDocument}
                />
              ))}
            </ul>
          )}
        </div>
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          Double-check any file before uploading: do not store information you would not want in
          your personal health record. You can delete a document at any time.
        </p>
      </div>
    </section>
  );
}
