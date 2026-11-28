import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, X, RefreshCw, Loader2, CheckCircle2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface FileUploadFieldProps {
  value?: string;
  onChange: (url: string) => void;
  validationRules?: Record<string, unknown> | null;
}

export const FileUploadField: React.FC<FileUploadFieldProps> = ({
  value,
  onChange,
  validationRules,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const rules = (validationRules || {}) as {
    max_size_mb?: number;
    allowed_file_types?: string;
    file_instructions?: string;
  };
  const maxSizeMb = rules.max_size_mb && rules.max_size_mb > 0 ? rules.max_size_mb : 5;
  const fileTypesStr = rules.allowed_file_types || 'PDF, DOC, DOCX, JPG, PNG';
  const fileInstructions = rules.file_instructions;

  const allowedExts = fileTypesStr
    .split(',')
    .map((s) => s.trim().replace(/^\./, '').toLowerCase())
    .filter(Boolean);
  const acceptAttr =
    allowedExts.length > 0
      ? allowedExts.map((e) => `.${e}`).join(',')
      : '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp';

  const processFile = async (file: File) => {
    if (file.size > maxSizeMb * 1024 * 1024) {
      toast.error(`File size cannot exceed ${maxSizeMb}MB`);
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || (allowedExts.length > 0 && !allowedExts.includes(ext))) {
      toast.error(`Unsupported file format. Allowed types: ${fileTypesStr}`);
      return;
    }

    setUploading(true);
    try {
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
      const fileName = `${Date.now()}-${sanitizedName}`;
      const { error } = await supabase.storage
        .from('company-assets')
        .upload(`applications/${fileName}`, file);

      if (error) {
        toast.error(error.message || 'Failed to upload file');
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from('company-assets').getPublicUrl(`applications/${fileName}`);

      onChange(publicUrl);
      toast.success('File uploaded');
    } finally {
      setUploading(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  // Extract display filename from URL
  const rawName = value ? decodeURIComponent(value.split('/').pop() || 'Uploaded file') : '';
  const displayName = rawName.replace(/^\d{10,}-/, '');
  const isImage = Boolean(value && /\.(jpg|jpeg|png|webp|gif)$/i.test(rawName));

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        onChange={handleFileSelected}
        className="hidden"
      />

      {value ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border p-3.5 transition-all ${
            isDragging
              ? 'border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-500/20'
              : 'border-emerald-200 bg-emerald-50/50'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {isImage ? (
                <a
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0 overflow-hidden rounded-lg border border-emerald-200 bg-white shadow-sm hover:opacity-90 transition-opacity"
                  title="Click to view full image"
                >
                  <img
                    src={value}
                    alt={displayName}
                    className="h-14 w-14 object-cover"
                  />
                </a>
              ) : (
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <FileText className="h-6 w-6" />
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600" />
                  <span className="text-xs font-semibold text-emerald-700">
                    Uploaded
                  </span>
                </div>
                <a
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-sm font-medium text-gray-900 hover:text-indigo-600 truncate transition-colors"
                  title={displayName}
                >
                  <span className="truncate">{displayName}</span>
                  <ExternalLink className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
                </a>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="h-8 text-xs bg-white hover:bg-slate-50"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <RefreshCw className="h-3 w-3 mr-1.5" />
                    Change
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={uploading}
                onClick={() => onChange('')}
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                title="Remove file"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {fileInstructions && (
            <div className="mt-2.5 pt-2 border-t border-emerald-200/60 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Allowed: {fileTypesStr} (Max: {maxSizeMb}MB)</span>
              <span className="text-primary font-medium">💡 {fileInstructions}</span>
            </div>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploading && inputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/20'
              : 'border-input bg-slate-50/40 hover:border-indigo-400 hover:bg-indigo-50/20'
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-2 pointer-events-none">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 transition-transform group-hover:scale-105">
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <UploadCloud className="h-5 w-5" />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-gray-800">
                {uploading ? 'Uploading file...' : isDragging ? 'Drop file here to upload' : 'Click to upload or drag & drop'}
              </p>
              <p className="text-xs text-muted-foreground">
                Allowed formats: <span className="font-semibold text-gray-700">{fileTypesStr}</span> (Max: {maxSizeMb}MB)
              </p>
            </div>
            {fileInstructions && (
              <span className="inline-block text-xs text-primary font-medium bg-primary/5 px-2.5 py-1 rounded border border-primary/20 mt-1">
                💡 {fileInstructions}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
