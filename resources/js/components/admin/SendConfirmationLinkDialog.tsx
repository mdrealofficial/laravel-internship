import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Loader2, Send, Mail, MessageSquare, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

interface SendConfirmationLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationIds: string[];
  recipientLabel: string;
  onSuccess?: () => void;
}

const DEFAULT_SUBJECT = 'Action Required: Confirm Your Interest in {{form_title}} ({{department_name}})';
const DEFAULT_EMAIL_BODY = `<div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb;">
  <div style="background-color: #4f46e5; padding: 32px 24px; text-align: center; border-bottom: 1px solid #e5e7eb;">
    <h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #ffffff;">Confirm Your Interest</h1>
    <p style="margin: 8px 0 0 0; font-size: 14px; color: #ffffff; opacity: 0.8;">{{form_title}} • {{department_name}}</p>
  </div>
  <div style="padding: 24px 24px 12px 24px; text-align: left; color: #374151; font-size: 16px; line-height: 1.6;">
    Dear {{applicant_name}},<br><br>Thank you for applying to "{{form_title}}" ({{department_name}}).<br><br>Before we proceed to the next stage of selection, please review the complete role description, responsibilities, schedule, requirements, and terms by clicking the button below, and confirm whether you would like to continue.
  </div>
  <div style="padding: 16px 24px; text-align: center;">
    <a href="{{confirmation_url}}" style="display: inline-block; padding: 12px 24px; background-color: #059669; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 6px;" target="_blank">Review &amp; Confirm Role</a>
  </div>
  <div style="padding: 12px 24px 24px 24px; text-align: left; color: #6b7280; font-size: 14px; line-height: 1.6;">
    Please submit your confirmation (Yes or No) at your earliest convenience.<br><br>Best regards,<br>Team
  </div>
</div>`;

const DEFAULT_SMS_BODY = `Dear {{applicant_name}}, please review the role details for {{form_title}} ({{department_name}}) and confirm if you wish to proceed: {{confirmation_url}}`;

export const SendConfirmationLinkDialog: React.FC<SendConfirmationLinkDialogProps> = ({
  open,
  onOpenChange,
  applicationIds,
  recipientLabel,
  onSuccess,
}) => {
  const [sendEmail, setSendEmail] = useState(true);
  const [sendSms, setSendSms] = useState(false);
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [emailBody, setEmailBody] = useState(DEFAULT_EMAIL_BODY);
  const [smsBody, setSmsBody] = useState(DEFAULT_SMS_BODY);
  const [sending, setSending] = useState(false);
  const [editRawEmail, setEditRawEmail] = useState(false);

  useEffect(() => {
    if (!open) return;
    const loadTemplates = async () => {
      const { data } = await supabase
        .from('notification_templates')
        .select('*')
        .eq('template_key', 'application_confirmation_request');

      if (data && data.length > 0) {
        const emailTpl = data.find((t: any) => t.template_type === 'email');
        const smsTpl = data.find((t: any) => t.template_type === 'sms');
        if (emailTpl) {
          if (emailTpl.subject) setSubject(emailTpl.subject);
          if (emailTpl.body_template) setEmailBody(emailTpl.body_template);
          setSendEmail(Boolean(emailTpl.is_enabled));
        }
        if (smsTpl) {
          if (smsTpl.body_template) setSmsBody(smsTpl.body_template);
        }
      }
    };
    loadTemplates();
  }, [open]);

  const handleSend = async () => {
    if (!sendEmail && !sendSms) {
      toast.error('Please select at least Email or SMS.');
      return;
    }
    if (applicationIds.length === 0) return;

    setSending(true);
    try {
      const res = await axios.post('/api/application-confirmation/send-links', {
        application_ids: applicationIds,
        send_email: sendEmail,
        send_sms: sendSms,
        subject,
        email_body: emailBody,
        sms_body: smsBody,
      });

      const sent = res.data?.sent_count ?? applicationIds.length;
      toast.success(`Confirmation link sent to ${sent} applicant${sent === 1 ? '' : 's'}!`);
      onOpenChange(false);
      onSuccess?.();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to send confirmation links');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Send Role Confirmation Check
          </DialogTitle>
          <DialogDescription>
            Send a personal confirmation link to <span className="font-semibold text-foreground">{recipientLabel}</span> so they can read the full role details and confirm whether they want to proceed (Yes / No).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex items-center gap-6 p-3 rounded-lg border bg-muted/40">
            <div className="flex items-center gap-2">
              <Switch id="confirm-send-email" checked={sendEmail} onCheckedChange={setSendEmail} />
              <Label htmlFor="confirm-send-email" className="flex items-center gap-1.5 cursor-pointer text-sm font-medium">
                <Mail className="h-4 w-4 text-primary" />
                Send Email
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="confirm-send-sms" checked={sendSms} onCheckedChange={setSendSms} />
              <Label htmlFor="confirm-send-sms" className="flex items-center gap-1.5 cursor-pointer text-sm font-medium">
                <MessageSquare className="h-4 w-4 text-emerald-600" />
                Send SMS
              </Label>
            </div>
          </div>

          <div className="text-xs text-muted-foreground bg-slate-50 dark:bg-zinc-900 border rounded-md p-2.5">
            Available placeholders:{' '}
            <code className="font-mono text-primary">{'{{applicant_name}}'}</code>,{' '}
            <code className="font-mono text-primary">{'{{form_title}}'}</code>,{' '}
            <code className="font-mono text-primary">{'{{department_name}}'}</code>,{' '}
            <code className="font-mono text-primary">{'{{confirmation_url}}'}</code>
          </div>

          {sendEmail && (
            <div className="space-y-3 border rounded-lg p-3">
              <div className="space-y-1.5">
                <Label htmlFor="confirm-email-subject" className="text-xs font-semibold">Email Subject</Label>
                <Input
                  id="confirm-email-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="confirm-email-body" className="text-xs font-semibold">Email Message</Label>
                  <button
                    type="button"
                    onClick={() => setEditRawEmail(!editRawEmail)}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    {editRawEmail ? 'Show Preview' : 'Edit HTML / Text'}
                  </button>
                </div>
                {!editRawEmail && (emailBody.includes('<div') || emailBody.includes('<a ')) ? (
                  <div
                    className="rounded-md border bg-slate-50 p-3 max-h-64 overflow-y-auto text-xs"
                    dangerouslySetInnerHTML={{
                      __html: emailBody
                        .replace(/<!-- TEMPLATE_JSON:[\s\S]*?-->/g, '')
                        .replace(/\{\{email_footer\}\}/g, ''),
                    }}
                  />
                ) : (
                  <Textarea
                    id="confirm-email-body"
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    rows={7}
                    className="text-sm font-mono"
                  />
                )}
              </div>
            </div>
          )}

          {sendSms && (
            <div className="space-y-1.5 border rounded-lg p-3">
              <Label htmlFor="confirm-sms-body" className="text-xs font-semibold">SMS Message</Label>
              <Textarea
                id="confirm-sms-body"
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
                rows={3}
                className="text-sm"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={sending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
            {sending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Send Confirmation Link
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
