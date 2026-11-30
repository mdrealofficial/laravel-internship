import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import axios from 'axios';
import { ApplicationForm as AppForm, FormField } from '@/types/database';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle, Loader2, BadgeDollarSign, Gift, ChevronRight, ChevronLeft, Check, CalendarDays, Clock, Building2, Briefcase, MapPin, Calendar, Mail } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { FormattedText } from '@/components/FormattedText';
import { CreativeDatePicker } from '@/components/ui/creative-date-picker';
import { FileUploadField } from '@/components/forms/FileUploadField';

export default function ApplicationFormPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const updateToken = searchParams.get('update');
  const navigate = useNavigate();
  const [form, setForm] = useState<AppForm | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string | string[]>>({});
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [introPreviewDeptId, setIntroPreviewDeptId] = useState<string>('');
  const [allDepartmentSkills, setAllDepartmentSkills] = useState<any[]>([]);
  const [showWelcome, setShowWelcome] = useState(true);
  const [draftReady, setDraftReady] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [isUpdateMode, setIsUpdateMode] = useState(false);
  const [updateApplicantName, setUpdateApplicantName] = useState('');

  // Basic applicant info schema
  const baseSchema = z.object({
    applicant_name: z.string().min(2, 'Name is required'),
    applicant_email: z.string().email('Valid email is required'),
    applicant_phone: z.string().min(10, 'Phone number is required (min 10 digits)'),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(baseSchema),
  });

  const watchedValues = watch();

  useEffect(() => {
    if (!form || !draftReady || submitted) return;
    if (!form.seo_meta?.save_progress) return;

    const hasAnyData =
      Boolean(watchedValues.applicant_name) ||
      Boolean(watchedValues.applicant_email) ||
      Boolean(watchedValues.applicant_phone) ||
      (form.is_multi_department && Boolean(selectedDepartmentId)) ||
      Object.keys(fieldValues).length > 0;

    if (hasAnyData) {
      try {
        localStorage.setItem(
          `form_draft_${form.id}`,
          JSON.stringify({
            applicant_name: watchedValues.applicant_name || '',
            applicant_email: watchedValues.applicant_email || '',
            applicant_phone: watchedValues.applicant_phone || '',
            selectedDepartmentId,
            fieldValues,
            savedAt: new Date().toISOString(),
          })
        );
      } catch (e) {
        // Ignore storage quota errors
      }
    }
  }, [
    form,
    draftReady,
    submitted,
    watchedValues.applicant_name,
    watchedValues.applicant_email,
    watchedValues.applicant_phone,
    selectedDepartmentId,
    fieldValues,
  ]);

  useEffect(() => {
    if (slug) {
      fetchForm();
    }
  }, [slug]);

  const fetchForm = async () => {
    const { data: formData } = await supabase
      .from('application_forms')
      .select('*, department:departments(*)')
      .eq('slug', slug)
      .eq('is_active', true)
      .single();

    if (!formData) {
      setLoading(false);
      return;
    }

    const { data: fieldsData } = await supabase
      .from('form_fields')
      .select('*')
      .eq('form_id', formData.id)
      .order('display_order');

    const { data: deptsData } = await supabase.from('departments').select('id, name');
    setDepartments(deptsData || []);

    if (formData.is_multi_department) {
      const { data: deptSkillsData } = await supabase
        .from('department_skills')
        .select('*')
        .order('display_order');
      setAllDepartmentSkills(deptSkillsData || []);
    } else {
      setSelectedDepartmentId(formData.department_id || '');
    }

    setForm(formData);
    setFields(fieldsData || []);

    // Track visitor analytics asynchronously
    axios
      .post('/api/analytics/form-visit', {
        form_id: formData.id,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        referrer: document.referrer || '',
      })
      .catch(() => {});

    if (updateToken) {
      try {
        const res = await axios.get('/api/application-update/load', { params: { token: updateToken } });
        const appData = res.data?.application;
        const savedResponses = res.data?.responses || {};
        if (appData && appData.form_id === formData.id) {
          setValue('applicant_name', appData.applicant_name || '');
          setValue('applicant_email', appData.applicant_email || '');
          setValue('applicant_phone', appData.applicant_phone || '');
          if (appData.department_id) {
            setSelectedDepartmentId(appData.department_id);
          }

          const restored: Record<string, string | string[]> = {};
          (fieldsData || []).forEach((f: FormField) => {
            const raw = savedResponses[f.id];
            if (raw !== undefined && raw !== null && raw !== '') {
              if (f.field_type === 'checkbox' || f.field_type === 'skills') {
                restored[f.id] = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
              } else {
                restored[f.id] = String(raw);
              }
            }
          });

          setFieldValues(restored);
          setIsUpdateMode(true);
          setUpdateApplicantName(appData.applicant_name || '');
          setShowWelcome(false);
          setCurrentStep(2);
        } else {
          toast.error('Invalid update link for this form.');
        }
      } catch (e) {
        toast.error('Invalid or expired update link.');
      }
    } else if (formData.seo_meta?.save_progress) {
      try {
        const rawDraft = localStorage.getItem(`form_draft_${formData.id}`);
        if (rawDraft) {
          const draft = JSON.parse(rawDraft);
          if (draft.applicant_name) setValue('applicant_name', draft.applicant_name);
          if (draft.applicant_email) setValue('applicant_email', draft.applicant_email);
          if (draft.applicant_phone) setValue('applicant_phone', draft.applicant_phone);
          if (formData.is_multi_department && draft.selectedDepartmentId) {
            setSelectedDepartmentId(draft.selectedDepartmentId);
          }
          if (draft.fieldValues && typeof draft.fieldValues === 'object') {
            setFieldValues(draft.fieldValues);
          }
          toast.info('Your previous progress has been restored.');
        }
      } catch (e) {
        // Ignore invalid draft JSON
      }
    }
    setDraftReady(true);
    setLoading(false);
  };

  const handleFieldChange = (fieldId: string, value: string | string[]) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleCheckboxChange = (fieldId: string, option: string, checked: boolean) => {
    const current = (fieldValues[fieldId] as string[]) || [];
    if (checked) {
      handleFieldChange(fieldId, [...current, option]);
    } else {
      handleFieldChange(fieldId, current.filter((v) => v !== option));
    }
  };

  const onSubmit = async (data: { applicant_name: string; applicant_email: string; applicant_phone?: string }) => {
    if (!form) return;

    if (form.is_multi_department && !selectedDepartmentId) {
      toast.error('Please select the department you are applying for');
      return;
    }

    // Validate required fields
    const missingRequired = fields.filter(
      (f) => f.is_required && !fieldValues[f.id]
    );

    if (missingRequired.length > 0) {
      toast.error(`Please fill in: ${missingRequired.map((f) => f.label).join(', ')}`);
      return;
    }

    setSubmitting(true);

    try {
      // Calculate skill score if a skills field is present
      let skillScore: number | null = null;
      const skillsField = fields.find((f) => f.field_type === 'skills');
      if (skillsField) {
        try {
          let config: any = null;
          if (skillsField.options) {
            const raw = Array.isArray(skillsField.options) ? skillsField.options[0] : skillsField.options;
            if (raw) {
              config = typeof raw === 'string' ? JSON.parse(raw) : raw;
            }
          }
          
          if (form.is_multi_department) {
            const configSkillsForDept = selectedDepartmentId && config?.departments?.[selectedDepartmentId];
            const selectedNames = (fieldValues[skillsField.id] as string[]) || [];

            if (configSkillsForDept && Array.isArray(configSkillsForDept)) {
              let earnedPoints = 0;
              let totalPossiblePoints = 0;
              
              configSkillsForDept.forEach((s: any) => {
                if (s.enabled) {
                  totalPossiblePoints += Number(s.points) || 0;
                  if (selectedNames.includes(s.name)) {
                    earnedPoints += Number(s.points) || 0;
                  }
                }
              });

              if (totalPossiblePoints > 0) {
                skillScore = Math.round((earnedPoints / totalPossiblePoints) * 100);
              } else {
                skillScore = 0;
              }
            } else {
              // Fallback to database skills
              const deptSkills = allDepartmentSkills.filter(s => s.department_id === selectedDepartmentId);
              if (deptSkills.length > 0) {
                const selectedCount = deptSkills.filter(s => selectedNames.includes(s.skill_name)).length;
                skillScore = Math.round((selectedCount / deptSkills.length) * 100);
              } else {
                skillScore = 0;
              }
            }
          } else {
            if (config && config.skills) {
              const selectedNames = (fieldValues[skillsField.id] as string[]) || [];
              let earnedPoints = 0;
              let totalPossiblePoints = 0;
              
              config.skills.forEach((s: any) => {
                if (s.enabled) {
                  totalPossiblePoints += Number(s.points) || 0;
                  if (selectedNames.includes(s.name)) {
                    earnedPoints += Number(s.points) || 0;
                  }
                }
              });

              if (totalPossiblePoints > 0) {
                skillScore = Math.round((earnedPoints / totalPossiblePoints) * 100);
              } else {
                skillScore = 0;
              }
            }
          }
        } catch (e) {
          console.error('Failed to parse skills configuration during score calculation:', e);
        }
      }

      if (isUpdateMode && updateToken) {
        const updateResponses = fields.map((field) => {
          let val = Array.isArray(fieldValues[field.id])
            ? (fieldValues[field.id] as string[]).join(', ')
            : fieldValues[field.id] || null;

          if (field.field_type === 'range' && val === null) {
            val = field.options?.[0] || '0';
          }

          return {
            field_id: field.id,
            response_value: val,
            file_url: field.field_type === 'file' ? val : null,
          };
        });

        await axios.post('/api/application-update/submit', {
          token: updateToken,
          department_id: selectedDepartmentId || null,
          skill_score: skillScore,
          responses: updateResponses,
        });

        setSubmitted(true);
        return;
      }

      // Create application
      const { data: application, error: appError } = await supabase
        .from('applications')
        .insert({
          form_id: form.id,
          department_id: selectedDepartmentId || null,
          applicant_name: data.applicant_name,
          applicant_email: data.applicant_email,
          applicant_phone: data.applicant_phone || null,
          skill_score: skillScore,
        })
        .select()
        .single();

      if (appError) throw appError;

      // Create responses
      const responses = fields.map((field) => {
        let val = Array.isArray(fieldValues[field.id])
          ? (fieldValues[field.id] as string[]).join(', ')
          : fieldValues[field.id] || null;

        if (field.field_type === 'range' && val === null) {
          val = field.options?.[0] || '0';
        }

        return {
          application_id: application.id,
          field_id: field.id,
          response_value: val,
          file_url: field.field_type === 'file' ? val : null,
        };
      });

      const { error: respError } = await supabase.from('application_responses').insert(responses);
      if (respError) throw respError;

      // Send notification
      let deliveryStatus = 'failed';
      try {
        const { data: notifyData } = await supabase.functions.invoke('send-notification', {
          body: {
            template_key: 'application_submitted',
            recipient_email: data.applicant_email,
            recipient_phone: data.applicant_phone || null,
            data: {
              applicant_name: data.applicant_name,
              form_title: form.title,
            },
          },
        });

        if (notifyData && notifyData.success) {
          const emailSuccess = notifyData.results?.email?.success;
          const smsSuccess = notifyData.results?.sms?.success;
          if (emailSuccess && smsSuccess) {
            deliveryStatus = 'sent (Email & SMS)';
          } else if (emailSuccess) {
            deliveryStatus = 'sent (Email)';
          } else if (smsSuccess) {
            deliveryStatus = 'sent (SMS)';
          } else {
            deliveryStatus = 'sent';
          }
        }
      } catch (notifyErr) {
        console.error('Failed to send notification:', notifyErr);
      }

      await supabase
        .from('applications')
        .update({ delivery_status: deliveryStatus })
        .eq('id', application.id);

      try {
        localStorage.removeItem(`form_draft_${form.id}`);
      } catch (e) {
        // Ignore storage errors
      }
      setSubmitted(true);
    } catch (error) {
      console.error(error);
      toast.error('Failed to submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field: FormField) => {
    const options = field.options || [];

    switch (field.field_type) {
      case 'textarea':
        return (
          <Textarea
            placeholder={field.placeholder || ''}
            value={(fieldValues[field.id] as string) || ''}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            rows={4}
          />
        );

      case 'select':
        return (
          <Select
            value={(fieldValues[field.id] as string) || ''}
            onValueChange={(v) => handleFieldChange(field.id, v)}
          >
            <SelectTrigger>
              <SelectValue placeholder={field.placeholder || 'Select an option'} />
            </SelectTrigger>
            <SelectContent>
              {options.map((opt, i) => (
                <SelectItem key={i} value={opt}>
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'radio':
        return (
          <RadioGroup
            value={(fieldValues[field.id] as string) || ''}
            onValueChange={(v) => handleFieldChange(field.id, v)}
          >
            {options.map((opt, i) => (
              <div key={i} className="flex items-center space-x-2">
                <RadioGroupItem value={opt} id={`${field.id}-${i}`} />
                <Label htmlFor={`${field.id}-${i}`}>{opt}</Label>
              </div>
            ))}
          </RadioGroup>
        );

      case 'checkbox':
        return (
          <div className="space-y-2">
            {options.length > 0 ? (
              options.map((opt, i) => (
                <div key={i} className="flex items-center space-x-2">
                  <Checkbox
                    id={`${field.id}-${i}`}
                    checked={((fieldValues[field.id] as string[]) || []).includes(opt)}
                    onCheckedChange={(checked) =>
                      handleCheckboxChange(field.id, opt, checked === true)
                    }
                  />
                  <Label htmlFor={`${field.id}-${i}`}>{opt}</Label>
                </div>
              ))
            ) : (
              <div className="flex items-center space-x-2">
                <Checkbox
                  id={field.id}
                  checked={(fieldValues[field.id] as string) === 'true'}
                  onCheckedChange={(checked) =>
                    handleFieldChange(field.id, checked ? 'true' : 'false')
                  }
                />
                <Label htmlFor={field.id}>{field.label}</Label>
              </div>
            )}
          </div>
        );

      case 'file':
        return (
          <FileUploadField
            value={(fieldValues[field.id] as string) || ''}
            onChange={(url) => handleFieldChange(field.id, url)}
            validationRules={field.validation_rules}
          />
        );

      case 'range': {
        const min = Number(options[0]) || 0;
        const max = Number(options[1]) || 100;
        const step = Number(options[2]) || 1;
        const currentVal = fieldValues[field.id] !== undefined ? String(fieldValues[field.id]) : String(min);

        return (
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm font-medium">
              <span className="text-muted-foreground text-xs">Min: {min}</span>
              <span className="bg-primary/10 text-primary px-2.5 py-0.5 rounded-full text-xs font-bold">{currentVal}</span>
              <span className="text-muted-foreground text-xs">Max: {max}</span>
            </div>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={currentVal}
              onChange={(e) => handleFieldChange(field.id, e.target.value)}
              className="w-full accent-primary h-2 bg-secondary rounded-lg appearance-none cursor-pointer"
            />
            {field.placeholder && (
              <p className="text-xs text-muted-foreground">{field.placeholder}</p>
            )}
          </div>
        );
      }

      case 'skills': {
        let skillsConfig: { departmentId: string; skills: Array<{ id: string; name: string; enabled: boolean; points: number }>; departments?: Record<string, Array<{ id: string; name: string; enabled: boolean; points: number }>>; hidePoints?: boolean } | null = null;
        try {
          if (options) {
            const raw = Array.isArray(options) ? options[0] : options;
            if (raw) {
              skillsConfig = typeof raw === 'string' ? JSON.parse(raw) : raw;
            }
          }
        } catch (e) {
          skillsConfig = null;
        }

        const hidePoints = Boolean(skillsConfig?.hidePoints);

        let enabledSkills = [];

        if (form.is_multi_department) {
          if (selectedDepartmentId) {
            const configSkillsForDept = skillsConfig?.departments?.[selectedDepartmentId];
            if (configSkillsForDept && Array.isArray(configSkillsForDept)) {
              // ONLY show the enabled skills!
              enabledSkills = configSkillsForDept.filter((s: any) => s.enabled).map((s: any) => ({
                id: s.id,
                name: s.name,
                enabled: true,
                points: s.points
              }));
            } else {
              // Fallback to database skills
              const deptSkills = allDepartmentSkills.filter(s => s.department_id === selectedDepartmentId);
              const pointsPerSkill = deptSkills.length > 0 ? Math.round(100 / deptSkills.length) : 20;
              enabledSkills = deptSkills.map(s => ({
                id: s.id,
                name: s.skill_name,
                enabled: true,
                points: pointsPerSkill
              }));
            }
          }
        } else {
          enabledSkills = skillsConfig?.skills.filter(s => s.enabled) || [];
        }

        return (
          <div className="space-y-3">
            {form.is_multi_department && !selectedDepartmentId ? (
              <p className="text-sm text-muted-foreground italic">Please select a department above to load skills.</p>
            ) : enabledSkills.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground font-medium mb-2">
                  Select all the skills you possess:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {enabledSkills.map((skill) => (
                    <div key={skill.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`${field.id}-${skill.id}`}
                        checked={((fieldValues[field.id] as string[]) || []).includes(skill.name)}
                        onCheckedChange={(checked) =>
                          handleCheckboxChange(field.id, skill.name, checked === true)
                        }
                      />
                      <Label htmlFor={`${field.id}-${skill.id}`} className="cursor-pointer text-sm font-medium">
                        {skill.name} {!hidePoints && <span className="text-xs text-muted-foreground">({skill.points} pts)</span>}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground italic">No department skills configured for this field.</p>
            )}
          </div>
        );
      }

      case 'date':
        return (
          <CreativeDatePicker
            value={(fieldValues[field.id] as string) || ''}
            onChange={(val) => handleFieldChange(field.id, val)}
            placeholder={field.placeholder || 'Select a date'}
          />
        );

      default:
        return (
          <Input
            type={field.field_type}
            placeholder={field.placeholder || ''}
            value={(fieldValues[field.id] as string) || ''}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
          />
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">
              This application form is not available or has been closed.
            </p>
            <Button asChild>
              <Link to="/">View Open Positions</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (form.deadline && isPast(new Date(form.deadline))) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">
              The deadline for this application has passed.
            </p>
            <Button asChild>
              <Link to="/">View Open Positions</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50/70 px-4 py-12">
        <Card className="max-w-lg w-full border-slate-200/90 shadow-sm">
          <CardContent className="py-10 px-6 sm:px-8 text-center">
            <CheckCircle className="h-14 w-14 text-emerald-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-slate-900 mb-2">
              {isUpdateMode ? 'Application Updated!' : 'Application Submitted!'}
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              {isUpdateMode
                ? 'Thank you! Your missing application details have been saved successfully.'
                : 'Thank you for applying. We have received your application and will review it soon.'}
            </p>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-left mb-6">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 mt-0.5">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="space-y-1 text-xs leading-relaxed text-amber-900">
                  <p className="font-semibold text-sm">Check Your Email & Spam Folder</p>
                  <p>
                    We&apos;ve sent a confirmation email to your registered address. Please check if our email landed in your{' '}
                    <strong>Spam / Junk</strong> folder.
                  </p>
                  <p>
                    If it went to spam, please mark it as <strong>&ldquo;Not Spam&rdquo;</strong> so that all future important updates and interview invitations arrive directly in your main inbox.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <Button asChild className="bg-slate-900 hover:bg-slate-800">
                <Link to="/status">Track Application Status</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/">View More Opportunities</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Welcome/Details screen (step 0)
  if (showWelcome) {
    const isPaid = form.is_paid ?? false;
    const stipend = form.stipend_amount;
    const facilitiesList: string[] = form.facilities || [];
    const startDate = form.start_date;

    return (
      <div className="min-h-screen bg-slate-50/70 py-10 px-4">
        <div className="mx-auto max-w-2xl">
          {/* Back link */}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors mb-5"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Opportunities
          </Link>

          {/* Card */}
          <div className="rounded-xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
            {/* ── Header ───────────────────────────────────────────── */}
            <div className="px-6 pt-7 pb-6 sm:px-8 border-b border-slate-100">
              {/* Badges row */}
              <div className="flex flex-wrap items-center gap-2 mb-3.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium border ${
                    isPaid
                      ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200/80'
                      : 'bg-slate-100/80 text-slate-700 border-slate-200'
                  }`}
                >
                  <BadgeDollarSign className="h-3.5 w-3.5" />
                  {isPaid ? 'Paid Internship' : 'Unpaid Internship'}
                </span>
                {form.batch_name && (
                  <span className="inline-flex items-center rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600">
                    {form.batch_name}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight mb-2">
                {form.title}
              </h1>
              {Array.isArray(form.seeking_positions) && form.seeking_positions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2.5 mb-3">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Positions:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {form.seeking_positions.map((pos, idx) => (
                      <Badge
                        key={idx}
                        variant="secondary"
                        className="bg-slate-100 hover:bg-slate-200/70 text-slate-700 border border-slate-200/80 rounded-md font-medium text-[11px] px-2 py-0.5"
                      >
                        {pos}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {!form.is_multi_department && (
                <>
                  {form.description && !form.seo_meta?.hidden_sections?.description && (
                    <FormattedText text={form.description} className="text-sm text-slate-600 leading-relaxed space-y-2 mt-3" />
                  )}

                  {form.responsibilities && !form.seo_meta?.hidden_sections?.responsibilities && (
                    <div className="mt-6 border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3">Responsibilities</h3>
                      <FormattedText text={form.responsibilities} className="text-sm text-gray-600 space-y-2" />
                    </div>
                  )}

                  {form.requirements && !form.seo_meta?.hidden_sections?.requirements && (
                    <div className="mt-6 border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3">Requirements</h3>
                      <FormattedText text={form.requirements} className="text-sm text-gray-600 space-y-2" />
                    </div>
                  )}

                  {form.preferred_skills && !form.seo_meta?.hidden_sections?.preferred_skills && (
                    <div className="mt-6 border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3">Preferred Skills</h3>
                      <FormattedText text={form.preferred_skills} className="text-sm text-gray-600 space-y-2" />
                    </div>
                  )}

                  {form.benefits && !form.seo_meta?.hidden_sections?.benefits && (
                    <div className="mt-6 border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3">Benefits</h3>
                      <FormattedText text={form.benefits} className="text-sm text-gray-600 space-y-2" />
                    </div>
                  )}
                </>
              )}

              {/* ── Key info pills ──────────────────────────────────── */}
              {(startDate || form.deadline || form.department) && (
                <div className="flex flex-wrap gap-2.5 mt-5 pt-4 border-t border-slate-100">
                  {form.deadline && (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      <span className="text-xs text-slate-500">Application Deadline:</span>
                      <span className="text-xs font-semibold text-slate-800">{format(new Date(form.deadline), 'MMM d, yyyy')}</span>
                    </div>
                  )}
                  {startDate && (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
                      <span className="text-xs text-slate-500">Joining Date:</span>
                      <span className="text-xs font-semibold text-slate-800">{format(new Date(startDate), 'MMM d, yyyy')}</span>
                    </div>
                  )}
                  {form.department && (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5">
                      <Building2 className="h-3.5 w-3.5 text-slate-500" />
                      <span className="text-xs text-slate-500">Department:</span>
                      <span className="text-xs font-semibold text-slate-800">{form.department.name}</span>
                    </div>
                  )}
                </div>
              )}

              {/* ── Department-wise details (Multi-Department) ──────── */}
              {form.is_multi_department && (() => {
                const availableDepts = form.allowed_departments?.length
                  ? departments.filter(d => form.allowed_departments!.includes(d.id))
                  : departments;
                if (availableDepts.length === 0) return null;

                const activeDeptId = (introPreviewDeptId && availableDepts.some(d => d.id === introPreviewDeptId))
                  ? introPreviewDeptId
                  : (selectedDepartmentId && availableDepts.some(d => d.id === selectedDepartmentId))
                    ? selectedDepartmentId
                    : availableDepts[0].id;

                const deptDetail = form.seo_meta?.department_details?.[activeDeptId];
                const deptDesc = (deptDetail?.description?.trim() || form.description) && !form.seo_meta?.hidden_sections?.description
                  ? (deptDetail?.description?.trim() || form.description)
                  : null;
                const deptResp = (deptDetail?.responsibilities?.trim() || form.responsibilities) && !form.seo_meta?.hidden_sections?.responsibilities
                  ? (deptDetail?.responsibilities?.trim() || form.responsibilities)
                  : null;
                const deptReq = (deptDetail?.requirements?.trim() || form.requirements) && !form.seo_meta?.hidden_sections?.requirements
                  ? (deptDetail?.requirements?.trim() || form.requirements)
                  : null;
                const deptSkills = (deptDetail?.preferred_skills?.trim() || form.preferred_skills) && !form.seo_meta?.hidden_sections?.preferred_skills
                  ? (deptDetail?.preferred_skills?.trim() || form.preferred_skills)
                  : null;
                const deptBenefits = (deptDetail?.benefits?.trim() || form.benefits) && !form.seo_meta?.hidden_sections?.benefits
                  ? (deptDetail?.benefits?.trim() || form.benefits)
                  : null;

                return (
                  <div className="mt-6 pt-5 border-t border-slate-100 space-y-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Building2 className="h-4 w-4 text-slate-600" />
                        <h3 className="text-sm font-bold text-slate-900">Department Details</h3>
                      </div>
                      <p className="text-xs text-slate-500">
                        Select a department to view its description, responsibilities, requirements, preferred skills, and benefits.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {availableDepts.map((dept) => {
                        const isSelected = activeDeptId === dept.id;
                        return (
                          <button
                            key={dept.id}
                            type="button"
                            onClick={() => {
                              setIntroPreviewDeptId(dept.id);
                              setSelectedDepartmentId(dept.id);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-all ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {dept.name}
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 space-y-5">
                      {deptDesc && (
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Description</h4>
                          <FormattedText text={deptDesc} className="text-sm text-slate-600 leading-relaxed space-y-2" />
                        </div>
                      )}
                      {deptResp && (
                        <div className={deptDesc ? 'pt-4 border-t border-slate-200/70' : ''}>
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Responsibilities</h4>
                          <FormattedText text={deptResp} className="text-sm text-slate-600 space-y-2" />
                        </div>
                      )}
                      {deptReq && (
                        <div className={(deptDesc || deptResp) ? 'pt-4 border-t border-slate-200/70' : ''}>
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Requirements</h4>
                          <FormattedText text={deptReq} className="text-sm text-slate-600 space-y-2" />
                        </div>
                      )}
                      {deptSkills && (
                        <div className={(deptDesc || deptResp || deptReq) ? 'pt-4 border-t border-slate-200/70' : ''}>
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Preferred Skills</h4>
                          <FormattedText text={deptSkills} className="text-sm text-slate-600 space-y-2" />
                        </div>
                      )}
                      {deptBenefits && (
                        <div className={(deptDesc || deptResp || deptReq || deptSkills) ? 'pt-4 border-t border-slate-200/70' : ''}>
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Benefits</h4>
                          <FormattedText text={deptBenefits} className="text-sm text-slate-600 space-y-2" />
                        </div>
                      )}
                      {!deptDesc && !deptResp && !deptReq && !deptSkills && !deptBenefits && (
                        <p className="text-xs text-slate-500 italic">No additional details have been added for this department yet.</p>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* ── Body ─────────────────────────────────────────────── */}
            <div className="px-6 py-6 sm:px-8 space-y-6">

              {/* Internship type & work environment */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className={`flex h-6 w-6 items-center justify-center rounded-md ${isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200/80 text-slate-700'}`}>
                      <BadgeDollarSign className="h-3.5 w-3.5" />
                    </div>
                    <p className="font-semibold text-slate-900 text-sm">
                      {isPaid ? 'Paid Internship' : 'Unpaid Internship'}
                    </p>
                  </div>
                  {isPaid ? (
                    stipend ? (
                      <div>
                        <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">Monthly Stipend</p>
                        <p className="text-2xl font-bold text-slate-900 leading-none">
                          BDT {Number(stipend).toLocaleString()}
                          <span className="text-xs font-normal text-slate-500 ml-1">/month</span>
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600 leading-relaxed">Compensation details will be shared upon selection.</p>
                    )
                  ) : (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      No monetary compensation is provided — you will gain hands-on experience, real-world skills, and mentorship.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                  <div className="flex items-center gap-2.5 mb-3.5">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-200/80 text-slate-700">
                      <Briefcase className="h-3.5 w-3.5" />
                    </div>
                    <p className="font-semibold text-slate-900 text-sm">Work Environment</p>
                  </div>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      {form.job_type && (
                        <div className="flex items-start gap-2">
                          <Briefcase className="h-3.5 w-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                          <div className="text-xs">
                            <span className="text-[11px] text-slate-500 block leading-none mb-1">Type</span>
                            <span className="font-medium text-slate-800">{form.job_type}</span>
                          </div>
                        </div>
                      )}
                      {form.office_timing && (
                        <div className="flex items-start gap-2">
                          <Clock className="h-3.5 w-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                          <div className="text-xs">
                            <span className="text-[11px] text-slate-500 block leading-none mb-1">Timing</span>
                            <span className="font-medium text-slate-800">{form.office_timing}</span>
                          </div>
                        </div>
                      )}
                    </div>
                    {form.working_days && (
                      <div className="flex items-start gap-2">
                        <Calendar className="h-3.5 w-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <span className="text-[11px] text-slate-500 block leading-none mb-1">Working Days</span>
                          <span className="font-medium text-slate-800">{form.working_days}</span>
                        </div>
                      </div>
                    )}
                    {form.job_location && (
                      <div className="flex items-start gap-2 pt-1 border-t border-slate-200/70">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <span className="text-[11px] text-slate-500 block leading-none mb-1">Location</span>
                          <span className="font-medium text-slate-800 leading-relaxed block">
                            {form.job_location.replace(/\s*,\s*/g, ', ')}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Agreement */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500 leading-relaxed mb-4">
                  By clicking <strong className="text-slate-800 font-semibold">Agree & Continue</strong>, you confirm that you have read and understood the internship details above and agree to proceed with your application.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    id="agree-and-continue"
                    onClick={() => setShowWelcome(false)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors active:scale-[0.99]"
                  >
                    Agree & Continue
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <Link
                    to="/"
                    className="sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Go Back
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/70 py-12">
      <div className="container mx-auto px-4">
        <div className="max-w-2xl mx-auto">
          <Button variant="ghost" asChild className="mb-6">
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Opportunities
            </Link>
          </Button>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">{form.title}</CardTitle>
              {Array.isArray(form.seeking_positions) && form.seeking_positions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Seeking Positions:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {form.seeking_positions.map((pos, idx) => (
                      <Badge
                        key={idx}
                        variant="secondary"
                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100 rounded-md font-medium text-[11px] px-2 py-0.5"
                      >
                        {pos}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {form.description && !form.seo_meta?.hidden_sections?.description && (
                <div className="text-sm text-muted-foreground mt-2">
                  <FormattedText text={form.description} />
                </div>
              )}
              {form.deadline && (
                <p className="text-sm text-muted-foreground">
                  Deadline: {format(new Date(form.deadline), 'MMMM d, yyyy')}
                </p>
              )}
            </CardHeader>
            <CardContent>
              {(() => {
                const customFields = fields.filter(f => {
                  const validationRules = f.validation_rules as { isSystemField?: boolean } | null;
                  return !validationRules?.isSystemField;
                });
                const hasCustomFields = customFields.length > 0;

                const handleNextStep = async () => {
                  const isStep1Valid = await trigger(['applicant_name', 'applicant_email', 'applicant_phone']);
                  if (!isStep1Valid) return;

                  if (form.is_multi_department && !selectedDepartmentId) {
                    toast.error('Please select the department you are applying for');
                    return;
                  }

                  setCurrentStep(2);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                };

                return (
                  <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    {hasCustomFields && (
                      <div className="flex items-center justify-between gap-2 pb-4 border-b">
                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                          className="flex items-center gap-2 text-left group"
                        >
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                              currentStep === 1
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {currentStep > 1 ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : '1'}
                          </div>
                          <div>
                            <p className={`text-xs font-semibold ${currentStep === 1 ? 'text-gray-900' : 'text-muted-foreground'}`}>
                              Your Information
                            </p>
                          </div>
                        </button>

                        <div className={`h-0.5 flex-1 mx-2 rounded-full transition-colors ${currentStep === 2 ? 'bg-indigo-600' : 'bg-slate-200'}`} />

                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                              currentStep === 2
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            2
                          </div>
                          <div>
                            <p className={`text-xs font-semibold ${currentStep === 2 ? 'text-gray-900' : 'text-muted-foreground'}`}>
                              Application Questions
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Step 1: Basic Info (kept mounted so react-hook-form retains values) */}
                    <div className={currentStep === 1 || !hasCustomFields ? 'space-y-4' : 'hidden'}>
                      <h3 className="font-semibold">Your Information</h3>
                      <div className="space-y-2">
                        <Label htmlFor="applicant_name">
                          Full Name <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="applicant_name"
                          {...register('applicant_name')}
                          placeholder="Enter your full name"
                        />
                        {errors.applicant_name && (
                          <p className="text-sm text-destructive">{errors.applicant_name.message as string}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="applicant_email">
                          Email <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="applicant_email"
                          type="email"
                          {...register('applicant_email')}
                          placeholder="Enter your email"
                        />
                        {errors.applicant_email && (
                          <p className="text-sm text-destructive">{errors.applicant_email.message as string}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="applicant_phone">
                          Phone Number <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="applicant_phone"
                          type="tel"
                          {...register('applicant_phone')}
                          placeholder="Enter your phone number"
                        />
                        {errors.applicant_phone && (
                          <p className="text-sm text-destructive">{errors.applicant_phone.message as string}</p>
                        )}
                      </div>
                      {form.is_multi_department && (
                        <div className="space-y-2">
                          <Label htmlFor="selected_department">
                            Applying Department <span className="text-destructive">*</span>
                          </Label>
                          <Select
                            value={selectedDepartmentId}
                            onValueChange={(v) => {
                              setSelectedDepartmentId(v);
                              const skillsField = fields.find((f) => f.field_type === 'skills');
                              if (skillsField) {
                                handleFieldChange(skillsField.id, []);
                              }
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select a department" />
                            </SelectTrigger>
                            <SelectContent>
                              {departments
                                .filter((d) => form.allowed_departments?.includes(d.id))
                                .map((dept) => (
                                  <SelectItem key={dept.id} value={dept.id}>
                                    {dept.name}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    {/* Step 2: Dynamic Fields */}
                    {hasCustomFields && currentStep === 2 && (
                      <div className="space-y-6">
                        {isUpdateMode && (
                          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-950 space-y-1">
                            <p className="font-semibold text-sm text-indigo-900">
                              Updating Application for {updateApplicantName}
                            </p>
                            <p className="text-indigo-800/90 leading-relaxed">
                              Your previously uploaded files and saved answers are already pre-filled below. Please complete any missing fields and click <strong>Update Application</strong>.
                            </p>
                          </div>
                        )}
                        <h3 className="font-semibold">Application Questions</h3>
                        {customFields.map((field) => (
                          <div key={field.id} className="space-y-2">
                            <Label className="flex items-center gap-1.5">
                              <span>
                                {field.label}
                                {field.is_required && <span className="text-destructive ml-1">*</span>}
                              </span>
                              {isUpdateMode && (!fieldValues[field.id] || (Array.isArray(fieldValues[field.id]) && (fieldValues[field.id] as string[]).length === 0)) && (
                                <Badge variant="outline" className="text-[10px] border-amber-300 bg-amber-50 text-amber-800 px-1.5 py-0">
                                  Missing
                                </Badge>
                              )}
                            </Label>
                            {renderField(field)}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Navigation / Submit Buttons */}
                    {hasCustomFields && currentStep === 1 ? (
                      <Button type="button" className="w-full" onClick={handleNextStep}>
                        Next: Application Questions
                        <ChevronRight className="h-4 w-4 ml-2" />
                      </Button>
                    ) : (
                      <div className={hasCustomFields ? 'flex items-center gap-3 pt-2' : ''}>
                        {hasCustomFields && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setCurrentStep(1);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            disabled={submitting}
                          >
                            <ChevronLeft className="h-4 w-4 mr-1" />
                            Back
                          </Button>
                        )}
                        <Button type="submit" className="flex-1 w-full" disabled={submitting}>
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              {isUpdateMode ? 'Updating...' : 'Submitting...'}
                            </>
                          ) : (
                            isUpdateMode ? 'Update Application' : 'Submit Application'
                          )}
                        </Button>
                      </div>
                    )}
                  </form>
                );
              })()}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
