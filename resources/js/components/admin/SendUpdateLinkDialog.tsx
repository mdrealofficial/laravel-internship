import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Loader2, Send, Mail, MessageSquare } from 'lucide-react';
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

interface SendUpdateLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationIds: string[];
  recipientLabel: string;
  onSuccess?: () => void;
}

const DEFAULT_SUBJECT = 'Action Required: Please Complete Missing Info for {{form_title}}';
const DEFAULT_EMAIL_BODY = `Dear {{applicant_name}},

Due to a temporary technical issue during a form update, some of your text responses for "{{form_title}}" were not saved properly. Your uploaded files (such as your photo, CV, and certificates) are safely preserved.

Please click the personal link below to quickly fill in any missing fields (your existing data is already pre-filled):

{{update_url}}

We sincerely apologize for the inconvenience and appreciate your quick response.`;

const DEFAULT_SMS_BODY = `Dear {{applicant_name}}, due to a temporary technical issue, please complete your missing info for {{form_title}} using this link: {{update_url}}`;

export const SendUpdateLinkDialog: React.FC<SendUpdateLinkDialogProps> = ({
  open,
  onOpenChange,
  applicationIds,
  recipientLabel,
  onSuccess,
}) => {
  const [sendEmail, setSendEmail] = useState(true);
  const [sendSms, setSendSms] = useState(true);
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [emailBody, setEmailBody] = useState(DEFAULT_EMAIL_BODY);
  const [smsBody, setSmsBody] = useState(DEFAULT_SMS_BODY);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    const loadTemplates = async () => {
      const { data } = await supabase
        .from('notification_templates')
        .select('*')
        .eq('template_key', 'application_update_request');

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
          setSendSms(Boolean(smsTpl.is_enabled));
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
      const res = await axios.post('/api/application-update/send-links', {
        application_ids: applicationIds,
        send_email: sendEmail,
        send_sms: sendSms,
        subject,
        email_body: emailBody,
        sms_body: smsBody,
      });

      const sent = res.data?.sent_count ?? applicationIds.length;
      toast.success(`Update link sent to ${sent} applicant${sent === 1 ? '' : 's'}!`);
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || 'Failed to send update links');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Send Form Update Link</DialogTitle>
          <DialogDescription>
            Sending to <strong>{recipientLabel}</strong>. Each applicant will receive a unique secure link that opens directly on the form questions with their existing data pre-filled.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex flex-wrap gap-4 p-3 rounded-lg bg-muted/40 border">
            <div className="flex items-center gap-2">
              <Switch id="send-email-toggle" checked={sendEmail} onCheckedChange={setSendEmail} />
              <Label htmlFor="send-email-toggle" className="text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                <Mail className="h-3.5 w-3.5 text-indigo-600" />
                Send Email
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="send-sms-toggle" checked={sendSms} onCheckedChange={setSendSms} />
              <Label htmlFor="send-sms-toggle" className="text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                Send SMS
              </Label>
            </div>
          </div>

          {sendEmail && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="update-subject" className="text-xs font-semibold">Email Subject</Label>
                <Input
                  id="update-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="update-email-body" className="text-xs font-semibold">Email Message</Label>
                <Textarea
                  id="update-email-body"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  rows={6}
                  className="text-xs"
                />
              </div>
            </div>
          )}

          {sendSms && (
            <div className="space-y-1.5">
              <Label htmlFor="update-sms-body" className="text-xs font-semibold">SMS Message</Label>
              <Textarea
                id="update-sms-body"
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
                rows={3}
                className="text-xs"
              />
            </div>
          )}

          <p className="text-[11px] text-muted-foreground">
            Available placeholders: <code className="font-mono">{'{{applicant_name}}'}</code>,{' '}
            <code className="font-mono">{'{{form_title}}'}</code>,{' '}
            <code className="font-mono">{'{{update_url}}'}</code>
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={sending} className="gap-2">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send Update Link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
