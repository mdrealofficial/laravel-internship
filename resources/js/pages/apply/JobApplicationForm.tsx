import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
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
import { ApplicationForm as AppForm, FormField } from '@/types/database';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle, Loader2, BadgeDollarSign, Gift, ChevronRight, ChevronLeft, Check, CalendarDays, Clock, Building2, Briefcase, MapPin, Calendar } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { FormattedText } from '@/components/FormattedText';
import { CreativeDatePicker } from '@/components/ui/creative-date-picker';

export default function JobApplicationFormPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState<AppForm | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string | string[]>>({});
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [allDepartmentSkills, setAllDepartmentSkills] = useState<any[]>([]);
  const [showWelcome, setShowWelcome] = useState(true);
  const [draftReady, setDraftReady] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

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
      .eq('form_type', 'job')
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

    if (formData.seo_meta?.save_progress) {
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

    if (formData.seo_meta && typeof formData.seo_meta === 'object') {
      const seo = formData.seo_meta as any;
      if (seo.metaTitle) {
        document.title = seo.metaTitle;
      } else {
        document.title = `${formData.title} | Job Application`;
      }

      let metaDesc = document.querySelector('meta[name="description"]');
      if (!metaDesc) {
        metaDesc = document.createElement('meta');
        metaDesc.setAttribute('name', 'description');
        document.head.appendChild(metaDesc);
      }
      metaDesc.setAttribute('content', seo.metaDescription || formData.description || '');

      let metaKeywords = document.querySelector('meta[name="keywords"]');
      if (!metaKeywords) {
        metaKeywords = document.createElement('meta');
        metaKeywords.setAttribute('name', 'keywords');
        document.head.appendChild(metaKeywords);
      }
      metaKeywords.setAttribute('content', seo.metaKeywords || '');

      // OpenGraph OG Tags
      let ogTitle = document.querySelector('meta[property="og:title"]');
      if (!ogTitle) {
        ogTitle = document.createElement('meta');
        ogTitle.setAttribute('property', 'og:title');
        document.head.appendChild(ogTitle);
      }
      ogTitle.setAttribute('content', seo.metaTitle || formData.title);

      let ogDesc = document.querySelector('meta[property="og:description"]');
      if (!ogDesc) {
        ogDesc = document.createElement('meta');
        ogDesc.setAttribute('property', 'og:description');
        document.head.appendChild(ogDesc);
      }
      ogDesc.setAttribute('content', seo.metaDescription || formData.description || '');
    } else {
      document.title = `${formData.title} | Job Application`;
    }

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

    const missingRequired = fields.filter(
      (f) => f.is_required && !fieldValues[f.id]
    );

    if (missingRequired.length > 0) {
      toast.error(`Please fill in: ${missingRequired.map((f) => f.label).join(', ')}`);
      return;
    }

    setSubmitting(true);

    try {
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

      let initialStatus = 'submitted';
      if (form.auto_screening && typeof form.auto_screening === 'object') {
        const rules = form.auto_screening as any;
        if (rules.enabled) {
          const threshold = Number(rules.minScore) || 0;
          const currentScore = skillScore ?? 0;
          if (currentScore >= threshold) {
            initialStatus = rules.passStatus || 'shortlisted';
          } else {
            initialStatus = rules.failStatus || 'rejected';
          }
        }
      }

      const { data: application, error: appError } = await supabase
        .from('applications')
        .insert({
          form_id: form.id,
          form_type: 'job',
          department_id: selectedDepartmentId || null,
          applicant_name: data.applicant_name,
          applicant_email: data.applicant_email,
          applicant_phone: data.applicant_phone || null,
          skill_score: skillScore,
          status: initialStatus,
        })
        .select()
        .single();

      if (appError) throw appError;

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

      let deliveryStatus = 'failed';
      try {
        const { data: notifyData } = await supabase.functions.invoke('send-notification', {
          body: {
            template_key: 'job_application_submitted',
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

      // Auto-screening status transition notification
      if (initialStatus !== 'submitted') {
        try {
          let templateKey = 'job_application_status_changed';
          if (initialStatus === 'approved') templateKey = 'job_application_approved';
          else if (initialStatus === 'rejected') templateKey = 'job_application_rejected';
          else if (initialStatus === 'shortlisted') templateKey = 'job_application_shortlisted';
          else if (initialStatus === 'reviewing') templateKey = 'job_application_reviewing';

          await supabase.functions.invoke('send-notification', {
            body: {
              template_key: templateKey,
              recipient_email: data.applicant_email,
              recipient_phone: data.applicant_phone || null,
              data: {
                applicant_name: data.applicant_name,
                form_title: form.title,
                status: initialStatus,
              },
            },
          });
        } catch (statusNotifyErr) {
          console.error('Failed to send status auto-screening notification:', statusNotifyErr);
        }
      }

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

      case 'file': {
        const rules = (field.validation_rules || {}) as { max_size_mb?: number; allowed_file_types?: string; file_instructions?: string };
        const maxSizeMb = rules.max_size_mb && rules.max_size_mb > 0 ? rules.max_size_mb : 5;
        const fileTypesStr = rules.allowed_file_types || 'PDF, DOC, DOCX, JPG, PNG';
        const fileInstructions = rules.file_instructions;

        // Parse allowed extensions
        const allowedExts = fileTypesStr
          .split(',')
          .map((s) => s.trim().replace(/^\./, '').toLowerCase())
          .filter(Boolean);
        const acceptAttr = allowedExts.length > 0 ? allowedExts.map((e) => `.${e}`).join(',') : '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp';

        return (
          <div className="border-2 border-dashed border-input rounded-md p-6 text-center space-y-3">
            <Input
              type="file"
              accept={acceptAttr}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;

                if (file.size > maxSizeMb * 1024 * 1024) {
                  toast.error(`File size cannot exceed ${maxSizeMb}MB`);
                  return;
                }

                const ext = file.name.split('.').pop()?.toLowerCase();
                if (!ext || (allowedExts.length > 0 && !allowedExts.includes(ext))) {
                  toast.error(`Unsupported file format. Allowed types: ${fileTypesStr}`);
                  return;
                }
                
                const sanitizedName = file.name.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
                const fileName = `${Date.now()}-${sanitizedName}`;
                const { data, error } = await supabase.storage
                  .from('company-assets')
                  .upload(`applications/${fileName}`, file);
                
                if (error) {
                  toast.error(error.message || 'Failed to upload file');
                  return;
                }
                
                const { data: { publicUrl } } = supabase.storage
                  .from('company-assets')
                  .getPublicUrl(`applications/${fileName}`);
                
                handleFieldChange(field.id, publicUrl);
                toast.success('File uploaded');
              }}
              className="cursor-pointer"
            />
            
            <div className="flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
              <span className="font-medium text-gray-600">
                Allowed formats: <span className="font-semibold text-gray-800">{fileTypesStr}</span> (Max: {maxSizeMb}MB)
              </span>
              {fileInstructions && (
                <span className="text-primary font-medium bg-primary/5 px-2.5 py-1 rounded border border-primary/20 mt-1">
                  💡 {fileInstructions}
                </span>
              )}
            </div>

            {fieldValues[field.id] && (
              <p className="text-sm font-medium text-emerald-600 mt-2">File uploaded successfully ✓</p>
            )}
          </div>
        );
      }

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
              enabledSkills = configSkillsForDept.filter((s: any) => s.enabled).map((s: any) => ({
                id: s.id,
                name: s.name,
                enabled: true,
                points: s.points
              }));
            } else {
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
              This job posting is not available or has been closed.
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
              The deadline for this job posting has passed.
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
      <div 
        className="min-h-screen flex items-center justify-center bg-white"
        style={{
          backgroundImage: `
            linear-gradient(rgba(99,102,241,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(99,102,241,0.04) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }}
      >
        <Card className="max-w-md">
          <CardContent className="py-12 text-center">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Application Submitted!</h2>
            <p className="text-muted-foreground mb-6">
              Thank you for applying. We will review your job application and get back to you soon.
            </p>
            <Button asChild>
              <Link to="/">View More Opportunities</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (showWelcome) {
    const salaryRange = form.salary_range;
    const facilitiesList: string[] = form.facilities || [];
    const startDate = form.start_date;

    return (
      <div
        className="min-h-screen py-10 px-4"
        style={{
          background: '#f8fafc',
          backgroundImage: `
            linear-gradient(rgba(99,102,241,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(99,102,241,0.04) 1px, transparent 1px)
          `,
          backgroundSize: '36px 36px',
        }}
      >
        <div className="mx-auto max-w-2xl">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-indigo-600 transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Opportunities
          </Link>

          <div className="rounded-2xl bg-white border border-gray-200 shadow-lg overflow-hidden">
            <div
              className="h-1.5 w-full"
              style={{ background: 'linear-gradient(90deg, #6366f1, #8b5cf6, #06b6d4)' }}
            />

            <div className="px-6 pt-8 pb-6 sm:px-8 border-b border-gray-100">
              {form.batch_name && (
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="inline-flex items-center rounded-full bg-slate-50 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
                    {form.batch_name}
                  </span>
                </div>
              )}

              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight mb-2">
                {form.title}
              </h1>
              {Array.isArray(form.seeking_positions) && form.seeking_positions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2 mb-3">
                  <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Seeking Positions:</span>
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
                <FormattedText text={form.description} className="text-sm text-gray-500 leading-relaxed space-y-2 mt-3" />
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

              {(startDate || form.deadline || form.department) && (
                <div className="flex flex-wrap gap-3 mt-5">
                  {startDate && (
                    <div className="flex items-center gap-2 rounded-xl bg-indigo-50 border border-indigo-100 px-3.5 py-2.5">
                      <div className="flex-shrink-0 rounded-lg bg-indigo-100 p-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-indigo-600" />
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-indigo-400 uppercase tracking-wide leading-none mb-0.5">Expected Start</p>
                        <p className="text-xs font-bold text-indigo-700">{format(new Date(startDate), 'MMM d, yyyy')}</p>
                      </div>
                    </div>
                  )}
                  {form.deadline && (
                    <div className="flex items-center gap-2 rounded-xl bg-orange-50 border border-orange-100 px-3.5 py-2.5">
                      <div className="flex-shrink-0 rounded-lg bg-orange-100 p-1.5">
                        <Clock className="h-3.5 w-3.5 text-orange-600" />
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-orange-400 uppercase tracking-wide leading-none mb-0.5">Deadline</p>
                        <p className="text-xs font-bold text-orange-700">{format(new Date(form.deadline), 'MMM d, yyyy')}</p>
                      </div>
                    </div>
                  )}
                  {form.department && (
                    <div className="flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-200 px-3.5 py-2.5">
                      <div className="flex-shrink-0 rounded-lg bg-gray-100 p-1.5">
                        <Building2 className="h-3.5 w-3.5 text-gray-500" />
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide leading-none mb-0.5">Department</p>
                        <p className="text-xs font-bold text-gray-700">{form.department.name}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-6 py-7 sm:px-8 space-y-7">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50 p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex-shrink-0 rounded-full bg-indigo-500 p-1.5 shadow-sm">
                      <Check className="h-4 w-4 text-white stroke-[3]" />
                    </div>
                    <p className="font-bold text-indigo-800 text-base">Salary & Compensation</p>
                  </div>
                  <div className="ml-10">
                    <p className="text-[11px] font-semibold text-indigo-500 uppercase tracking-widest mb-0.5">Salary Range</p>
                    <p className="text-3xl font-black text-indigo-700 leading-none">
                      {salaryRange || 'Negotiable'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50 p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex-shrink-0 rounded-full bg-indigo-500 p-1.5 shadow-sm">
                      <Briefcase className="h-4 w-4 text-white" />
                    </div>
                    <p className="font-bold text-indigo-800 text-base">Work Environment</p>
                  </div>
                  <div className="ml-10 space-y-3.5">
                    {form.job_type && (
                      <div className="flex items-center gap-2.5">
                        <Briefcase className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block leading-none mb-0.5">Job Type</span>
                          <span className="text-xs font-bold text-indigo-700">{form.job_type}</span>
                        </div>
                      </div>
                    )}
                    {form.job_location && (
                      <div className="flex items-center gap-2.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block leading-none mb-0.5">Location</span>
                          <span className="text-xs font-bold text-indigo-700">{form.job_location}</span>
                        </div>
                      </div>
                    )}
                    {form.office_timing && (
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block leading-none mb-0.5">Office Timing</span>
                          <span className="text-xs font-bold text-indigo-700">{form.office_timing}</span>
                        </div>
                      </div>
                    )}
                    {form.working_days && (
                      <div className="flex items-center gap-2.5">
                        <Calendar className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block leading-none mb-0.5">Working Days</span>
                          <span className="text-xs font-bold text-indigo-700">{form.working_days}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
                <p className="text-sm text-gray-500 leading-relaxed mb-5">
                  By clicking <strong className="text-gray-800">Agree & Continue</strong>, you confirm that you have read and understood the position details above and agree to proceed with your application.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    id="agree-and-continue"
                    onClick={() => setShowWelcome(false)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-lg transition-all hover:gap-3 hover:shadow-xl active:scale-95"
                    style={{
                      background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                      boxShadow: '0 4px 18px rgba(99,102,241,0.35)',
                    }}
                  >
                    Agree & Continue
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <Link
                    to="/"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-6 py-3 text-sm font-semibold text-gray-600 shadow-sm hover:bg-gray-50 hover:text-gray-900 transition-all"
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
    <div 
      className="min-h-screen bg-white py-12"
      style={{
        backgroundImage: `
          linear-gradient(rgba(99,102,241,0.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(99,102,241,0.04) 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px',
      }}
    >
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

                    {hasCustomFields && currentStep === 2 && (
                      <div className="space-y-6">
                        <h3 className="font-semibold">Application Questions</h3>
                        {customFields.map((field) => (
                          <div key={field.id} className="space-y-2">
                            <Label>
                              {field.label}
                              {field.is_required && <span className="text-destructive ml-1">*</span>}
                            </Label>
                            {renderField(field)}
                          </div>
                        ))}
                      </div>
                    )}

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
                              Submitting...
                            </>
                          ) : (
                            'Submit Application'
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
