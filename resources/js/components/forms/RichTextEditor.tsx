import React, { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Heading, List, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  minHeight?: string;
  extraHeaderAction?: React.ReactNode;
  isHidden?: boolean;
  onToggleHidden?: (hidden: boolean) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function inlineMarkdownToHtml(text: string): string {
  let escaped = escapeHtml(text);
  // Bold: **text**
  escaped = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic: *text*
  escaped = escaped.replace(/\*(.+?)\*/g, '<em>$1</em>');
  return escaped;
}

function markdownToHtml(md: string): string {
  if (!md) return '';
  const lines = md.split('\n');
  const htmlParts: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('### ')) {
      closeList();
      htmlParts.push(`<h3>${inlineMarkdownToHtml(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      closeList();
      htmlParts.push(`<h3>${inlineMarkdownToHtml(trimmed.slice(3))}</h3>`);
    } else if (trimmed.startsWith('# ')) {
      closeList();
      htmlParts.push(`<h3>${inlineMarkdownToHtml(trimmed.slice(2))}</h3>`);
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${inlineMarkdownToHtml(trimmed.slice(2))}</li>`);
    } else if (trimmed === '') {
      closeList();
      htmlParts.push('<div><br></div>');
    } else {
      closeList();
      htmlParts.push(`<div>${inlineMarkdownToHtml(rawLine)}</div>`);
    }
  }
  closeList();

  return htmlParts.join('');
}

function nodeToInlineMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '';

  const inner = Array.from(el.childNodes).map(nodeToInlineMarkdown).join('');
  if (!inner) return '';

  if (tag === 'strong' || tag === 'b') {
    return `**${inner}**`;
  }
  if (tag === 'em' || tag === 'i') {
    return `*${inner}*`;
  }
  return inner;
}

function htmlToMarkdown(html: string): string {
  if (!html) return '';
  const container = document.createElement('div');
  container.innerHTML = html;

  const lines: string[] = [];

  const processNode = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/\u00A0/g, ' ');
      if (txt.trim()) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const content = Array.from(el.childNodes).map(nodeToInlineMarkdown).join('').trim();
      if (content) lines.push(`### ${content}`);
    } else if (tag === 'ul' || tag === 'ol') {
      Array.from(el.children).forEach((li) => {
        const content = Array.from(li.childNodes).map(nodeToInlineMarkdown).join('').trim();
        if (content) lines.push(`- ${content}`);
      });
    } else if (tag === 'li') {
      const content = Array.from(el.childNodes).map(nodeToInlineMarkdown).join('').trim();
      if (content) lines.push(`- ${content}`);
    } else if (tag === 'div' || tag === 'p') {
      // Check if it contains block children
      const hasBlockChild = Array.from(el.children).some((c) =>
        ['div', 'p', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4'].includes(c.tagName.toLowerCase())
      );
      if (hasBlockChild) {
        Array.from(el.childNodes).forEach(processNode);
      } else {
        const content = Array.from(el.childNodes).map(nodeToInlineMarkdown).join('');
        if (content.trim() === '' && el.querySelector('br')) {
          lines.push('');
        } else {
          lines.push(content);
        }
      }
    } else if (tag === 'br') {
      lines.push('');
    } else {
      const content = nodeToInlineMarkdown(el);
      if (content) lines.push(content);
    }
  };

  Array.from(container.childNodes).forEach(processNode);

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  minHeight = 'min-h-[110px]',
  extraHeaderAction,
  isHidden = false,
  onToggleHidden,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current) {
      el.innerHTML = markdownToHtml(value || '');
      lastEmittedRef.current = value || '';
    }
  }, [value]);

  const handleInput = () => {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlToMarkdown(el.innerHTML);
    lastEmittedRef.current = md;
    onChange(md);
  };

  const execFormat = (command: string, val?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (command === 'formatBlock' && val) {
      // Toggle heading if already inside h3
      const selection = window.getSelection();
      const anchorNode = selection?.anchorNode;
      const parentH3 = anchorNode instanceof Element
        ? anchorNode.closest('h3')
        : anchorNode?.parentElement?.closest('h3');
      if (parentH3) {
        document.execCommand('formatBlock', false, 'div');
      } else {
        document.execCommand('formatBlock', false, val);
      }
    } else {
      document.execCommand(command, false, val);
    }
    handleInput();
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label htmlFor={id} className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
            {label}
          </Label>
          {isHidden && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
              <EyeOff className="h-2.5 w-2.5" />
              Hidden on Apply Page
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {extraHeaderAction}
          {onToggleHidden && (
            <div className="flex items-center gap-1.5 rounded-md border border-input bg-muted/30 px-2 py-0.5">
              {isHidden ? (
                <EyeOff className="h-3 w-3 text-amber-600" />
              ) : (
                <Eye className="h-3 w-3 text-muted-foreground" />
              )}
              <Label
                htmlFor={`${id}-hide-toggle`}
                className="text-[11px] font-medium text-muted-foreground cursor-pointer select-none"
              >
                Hide View
              </Label>
              <Switch
                id={`${id}-hide-toggle`}
                checked={isHidden}
                onCheckedChange={onToggleHidden}
                className="scale-75 origin-right"
              />
            </div>
          )}
        </div>
      </div>

      <div
        className={cn(
          'rounded-md border border-input bg-background shadow-sm overflow-hidden transition-opacity',
          isFocused && 'ring-1 ring-ring',
          isHidden && 'opacity-65'
        )}
      >
        <div className="flex items-center gap-1 bg-muted/20 p-1.5 border-b border-input">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-md flex items-center justify-center transition-all"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat('bold');
            }}
            title="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-md flex items-center justify-center transition-all"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat('italic');
            }}
            title="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-md flex items-center justify-center transition-all"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat('formatBlock', 'h3');
            }}
            title="Heading"
          >
            <Heading className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-md flex items-center justify-center transition-all"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat('insertUnorderedList');
            }}
            title="Bullet List"
          >
            <List className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div
          ref={editorRef}
          id={id}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          data-placeholder={placeholder || ''}
          className={cn(
            'w-full px-3 py-2 text-xs leading-relaxed outline-none overflow-y-auto max-h-[300px]',
            'prose prose-sm max-w-none dark:prose-invert',
            '[&_h3]:text-sm [&_h3]:font-bold [&_h3]:mt-2 [&_h3]:mb-1',
            '[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_li]:my-0.5',
            'empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground empty:before:pointer-events-none',
            minHeight
          )}
        />
      </div>
    </div>
  );
};
