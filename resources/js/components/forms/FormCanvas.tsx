import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2, Settings, Calendar as CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormFieldType } from '@/types/database';

export interface CanvasField {
  id: string;
  type: FormFieldType;
  label: string;
  placeholder: string;
  isRequired: boolean;
  options: string[];
  validationRules?: Record<string, unknown> | null;
}

interface SortableFieldProps {
  field: CanvasField;
  onEdit: (field: CanvasField) => void;
  onDelete: (id: string) => void;
}

function SortableField({ field, onEdit, onDelete }: SortableFieldProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const getFieldPreview = () => {
    switch (field.type) {
      case 'textarea':
        return (
          <textarea
            placeholder={field.placeholder || 'Enter text...'}
            className="w-full p-2 border border-input rounded-md bg-background text-sm resize-none"
            rows={3}
            disabled
          />
        );
      case 'select':
        return (
          <select className="w-full p-2 border border-input rounded-md bg-background text-sm" disabled>
            <option>{field.placeholder || 'Select an option...'}</option>
            {field.options.map((opt, i) => (
              <option key={i}>{opt}</option>
            ))}
          </select>
        );
      case 'radio':
        return (
          <div className="space-y-2">
            {field.options.length > 0 ? (
              field.options.map((opt, i) => (
                <label key={i} className="flex items-center gap-2 text-sm">
                  <input type="radio" disabled />
                  {opt}
                </label>
              ))
            ) : (
              <span className="text-muted-foreground text-sm">No options added</span>
            )}
          </div>
        );
      case 'checkbox':
        return (
          <div className="space-y-2">
            {field.options.length > 0 ? (
              field.options.map((opt, i) => (
                <label key={i} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled />
                  {opt}
                </label>
              ))
            ) : (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" disabled />
                {field.label}
              </label>
            )}
          </div>
        );
      case 'file': {
        const rules = (field.validationRules || {}) as { max_size_mb?: number; allowed_file_types?: string; file_instructions?: string };
        const maxSize = rules.max_size_mb || 5;
        const fileTypes = rules.allowed_file_types || 'PDF, DOC, DOCX, JPG, PNG';
        const instructions = rules.file_instructions;

        return (
          <div className="border-2 border-dashed border-input rounded-md p-4 text-center text-sm text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Click or drag to upload file</p>
            <p className="text-xs text-muted-foreground">
              Allowed: {fileTypes} • Max size: {maxSize}MB
            </p>
            {instructions && (
              <p className="text-xs text-primary font-medium">{instructions}</p>
            )}
          </div>
        );
      }
      case 'range': {
        const min = Number(field.options?.[0]) || 0;
        const max = Number(field.options?.[1]) || 100;
        const step = Number(field.options?.[2]) || 1;
        return (
          <div className="space-y-1">
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              defaultValue={Math.round((min + max) / 2)}
              className="w-full accent-primary cursor-not-allowed"
              disabled
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Min: {min}</span>
              <span>Max: {max}</span>
            </div>
          </div>
        );
      }
      case 'skills': {
        let hidePoints = false;
        try {
          if (field.options?.[0]) {
            const parsed = typeof field.options[0] === 'string' ? JSON.parse(field.options[0]) : field.options[0];
            hidePoints = Boolean(parsed?.hidePoints);
          }
        } catch (e) {}

        return (
          <div className="space-y-2 border border-dashed rounded p-3 bg-muted/30">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                Department Skills Checkboxes (Loaded dynamically at runtime)
              </p>
              {hidePoints && (
                <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">
                  Points Hidden
                </span>
              )}
            </div>
            <div className="space-y-1">
              {['Skill A', 'Skill B', 'Skill C'].map((skill, i) => (
                <label key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" disabled />
                  {skill} {hidePoints ? '' : '(Value: 100 / N points)'}
                </label>
              ))}
            </div>
          </div>
        );
      }
      case 'date':
        return (
          <div className="flex items-center gap-3 rounded-xl border border-input bg-background px-3 py-2 text-sm text-muted-foreground">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <CalendarIcon className="h-3.5 w-3.5" />
            </div>
            <span>{field.placeholder || 'Select a date'}</span>
          </div>
        );
      default:
        return (
          <input
            type={field.type}
            placeholder={field.placeholder || `Enter ${field.type}...`}
            className="w-full p-2 border border-input rounded-md bg-background text-sm"
            disabled
          />
        );
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-card border border-border rounded-lg p-4 ${
        isDragging ? 'opacity-50 shadow-lg' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          {...attributes}
          {...listeners}
          className="mt-1 cursor-grab text-muted-foreground hover:text-foreground"
        >
          <GripVertical className="h-5 w-5" />
        </button>
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-medium text-sm">
              {field.label}
              {field.isRequired && <span className="text-destructive ml-1">*</span>}
            </label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onEdit(field)}
              >
                <Settings className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onDelete(field.id)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {getFieldPreview()}
        </div>
      </div>
    </div>
  );
}

interface FormCanvasProps {
  fields: CanvasField[];
  onEditField: (field: CanvasField) => void;
  onDeleteField: (id: string) => void;
}

export function FormCanvas({ fields, onEditField, onDeleteField }: FormCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'form-canvas' });

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[400px] p-4 border-2 border-dashed rounded-lg transition-colors ${
        isOver ? 'border-primary bg-primary/5' : 'border-border'
      }`}
    >
      {fields.length === 0 ? (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          Drag fields here to build your form
        </div>
      ) : (
        <SortableContext items={fields} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {fields.map((field) => (
              <SortableField
                key={field.id}
                field={field}
                onEdit={onEditField}
                onDelete={onDeleteField}
              />
            ))}
          </div>
        </SortableContext>
      )}
    </div>
  );
}
