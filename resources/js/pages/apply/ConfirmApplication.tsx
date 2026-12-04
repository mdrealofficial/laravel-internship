import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { format } from 'date-fns';
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Building2,
  Clock,
  CalendarDays,
  BadgeDollarSign,
  Briefcase,
  MapPin,
  Calendar,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FormattedText } from '@/components/FormattedText';
import { ApplicationForm as AppForm } from '@/types/database';
import { toast } from 'sonner';

interface LoadedApplication {
  id: string;
  applicant_name: string;
  applicant_email: string;
  department_id: string | null;
  department_name: string | null;
  confirmation_status: 'pending' | 'confirmed' | 'declined' | null;
  confirmation_sent_at: string | null;
  confirmation_responded_at: string | null;
  confirmation_note: string | null;
}

export default function ConfirmApplication() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [application, setApplication] = useState<LoadedApplication | null>(null);
  const [form, setForm] = useState<AppForm | null>(null);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [selectedResponses, setSelectedResponses] = useState<{ field_id: string; label: string; value: string }[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [agreedRead, setAgreedRead] = useState(false);
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineNote, setDeclineNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (!token) {
        setError('Missing confirmation token.');
        setLoading(false);
        return;
      }

      try {
        const { data } = await axios.get('/api/application-confirmation/load', {
          params: { token },
        });
        setApplication(data.application);
        setForm(data.form);
        setSelectedResponses(data.selected_responses || []);
        const depts: { id: string; name: string }[] = data.departments || [];
        setDepartments(depts);
        if (data.application?.department_id) {
          setSelectedDeptId(data.application.department_id);
        } else if (depts.length > 0) {
          setSelectedDeptId(depts[0].id);
        }
      } catch (err: any) {
        setError(err?.response?.data?.error || 'Invalid or expired confirmation link.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [token]);

  const handleDecision = async (decision: 'confirmed' | 'declined') => {
    if (!token) return;
    if (decision === 'confirmed' && !agreedRead) {
      toast.error('Please check the confirmation box after reading the details.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axios.post('/api/application-confirmation/submit', {
        token,
        decision,
        note: decision === 'declined' ? declineNote : undefined,
        department_id: !application?.department_id ? selectedDeptId : undefined,
      });

      setApplication((prev) =>
        prev
          ? {
              ...prev,
              confirmation_status: data.confirmation_status,
              confirmation_responded_at: data.confirmation_responded_at,
              confirmation_note: data.confirmation_note,
            }
          : prev
      );
      toast.success(
        decision === 'confirmed'
          ? 'Thank you! Your confirmation has been recorded.'
          : 'Your response has been recorded. Thank you for letting us know.'
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to submit response.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mx-auto" />
          <p className="text-sm text-slate-500">Loading your application details...</p>
        </div>
      </div>
    );
  }

  if (error || !application || !form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md w-full border-slate-200 shadow-sm">
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <AlertCircle className="h-12 w-12 text-rose-500 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">Link Unavailable</h1>
            <p className="text-sm text-slate-600">{error || 'This confirmation link is invalid or expired.'}</p>
            <Button asChild variant="outline">
              <Link to="/opportunities">Browse Opportunities</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeDeptId = application.department_id || selectedDeptId || '';
  const activeDeptName =
    application.department_name ||
    departments.find((d) => d.id === activeDeptId)?.name ||
    form.department?.name ||
    null;

  const deptDetail = activeDeptId ? form.seo_meta?.department_details?.[activeDeptId] : undefined;
  const hidden = form.seo_meta?.hidden_sections || {};

  const roleDescription = !hidden.description ? (deptDetail?.description?.trim() || form.description) : null;
  const roleResponsibilities = !hidden.responsibilities ? (deptDetail?.responsibilities?.trim() || form.responsibilities) : null;
  const roleRequirements = !hidden.requirements ? (deptDetail?.requirements?.trim() || form.requirements) : null;
  const rolePreferredSkills = !hidden.preferred_skills ? (deptDetail?.preferred_skills?.trim() || form.preferred_skills) : null;
  const roleBenefits = !hidden.benefits ? (deptDetail?.benefits?.trim() || form.benefits) : null;

  const isPaid = form.is_paid;
  const stipend = form.stipend_amount;
  const startDate = form.start_date;
  const alreadyResponded = application.confirmation_status === 'confirmed' || application.confirmation_status === 'declined';

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Personalized Greeting Banner */}
        <div className="rounded-2xl border border-indigo-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 flex-shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Application Confirmation Required
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                Hello {application.applicant_name}, please review & confirm
              </h1>
              <p className="text-sm text-slate-600">
                Before we proceed with your application for <span className="font-semibold text-slate-800">{form.title}</span>, please carefully read the role details, schedule, and terms below, then confirm whether you want to join.
              </p>
            </div>
          </div>
        </div>

        {/* Already Responded Banner */}
        {alreadyResponded && (
          <div
            className={`rounded-2xl border p-6 shadow-sm ${
              application.confirmation_status === 'confirmed'
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-rose-200 bg-rose-50/70'
            }`}
          >
            <div className="flex items-start gap-3">
              {application.confirmation_status === 'confirmed' ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600 flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="h-6 w-6 text-rose-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">
                  {application.confirmation_status === 'confirmed'
                    ? 'You have confirmed to join & proceed!'
                    : 'You have declined to proceed'}
                </h2>
                {application.confirmation_responded_at && (
                  <p className="text-xs text-slate-600">
                    Recorded on {format(new Date(application.confirmation_responded_at), 'MMM d, yyyy h:mm a')}
                    {activeDeptName ? ` • Department: ${activeDeptName}` : ''}
                  </p>
                )}
                {application.confirmation_note && (
                  <p className="text-sm text-slate-700 mt-2 bg-white/70 rounded-lg px-3 py-2 border border-slate-200/70">
                    <span className="font-medium">Note:</span> {application.confirmation_note}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Role Details Card */}
        <Card className="border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-slate-100 bg-white space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                <BadgeDollarSign className="h-3.5 w-3.5 text-slate-500" />
                {isPaid ? 'Paid Internship' : 'Unpaid Internship'}
              </span>
              {form.batch_name && (
                <span className="inline-flex items-center rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {form.batch_name}
                </span>
              )}
              {activeDeptName && (
                <Badge className="bg-indigo-600 text-white hover:bg-indigo-600 text-xs px-2.5 py-1">
                  <Building2 className="h-3 w-3 mr-1" />
                  Applied Department: {activeDeptName}
                </Badge>
              )}
            </div>

            <h2 className="text-2xl font-bold text-slate-900">{form.title}</h2>

            {/* Fallback department selector ONLY if multi-department & application had no department_id */}
            {form.is_multi_department && !application.department_id && departments.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-semibold text-slate-700">Select Department to Review & Confirm:</p>
                <div className="flex flex-wrap gap-2">
                  {departments.map((dept) => (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setSelectedDeptId(dept.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-all ${
                        activeDeptId === dept.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {dept.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Key info pills */}
            {(startDate || form.deadline) && (
              <div className="flex flex-wrap gap-2.5 pt-2">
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
              </div>
            )}
          </div>

          <CardContent className="p-6 sm:p-8 space-y-6 bg-white">
            {/* Applicant's Selected Form Choices (e.g. Internship Mode) */}
            {selectedResponses.length > 0 && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 sm:p-5 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Your Selected Application Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedResponses.map((item) => (
                    <div key={item.field_id} className="rounded-lg bg-white border border-indigo-100 px-3.5 py-2.5">
                      <span className="text-[11px] font-medium text-slate-500 block">{item.label}</span>
                      <span className="text-sm font-semibold text-slate-900">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Compensation & Work Environment */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className={`flex h-6 w-6 items-center justify-center rounded-md ${isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200/80 text-slate-700'}`}>
                    <BadgeDollarSign className="h-3.5 w-3.5" />
                  </div>
                  <p className="font-semibold text-slate-900 text-sm">
                    {isPaid ? 'Paid Internship' : 'Unpaid Internship'}
                  </p>
                </div>
                {isPaid ? (
                  stipend ? (
                    <p className="text-xl font-bold text-slate-900">
                      BDT {Number(stipend).toLocaleString()}
                      <span className="text-xs font-normal text-slate-500 ml-1">/month</span>
                    </p>
                  ) : (
                    <p className="text-xs text-slate-600">Compensation details will be shared upon selection.</p>
                  )
                ) : (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    No monetary compensation is provided — you will gain hands-on experience, real-world skills, and mentorship.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-200/80 text-slate-700">
                    <Briefcase className="h-3.5 w-3.5" />
                  </div>
                  <p className="font-semibold text-slate-900 text-sm">Work Environment</p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {form.job_type && (
                    <div>
                      <span className="text-slate-500 block">Type</span>
                      <span className="font-medium text-slate-800">{form.job_type}</span>
                    </div>
                  )}
                  {form.office_timing && (
                    <div>
                      <span className="text-slate-500 block">Timing</span>
                      <span className="font-medium text-slate-800">{form.office_timing}</span>
                    </div>
                  )}
                  {form.working_days && (
                    <div className="col-span-2 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-medium text-slate-800">{form.working_days}</span>
                    </div>
                  )}
                  {form.job_location && (
                    <div className="col-span-2 flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <span className="font-medium text-slate-800">{form.job_location}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Department-Specific / Form-Level Details */}
            {roleDescription && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Description</h3>
                <FormattedText text={roleDescription} className="text-sm text-slate-600 leading-relaxed space-y-2" />
              </div>
            )}

            {roleResponsibilities && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Responsibilities</h3>
                <FormattedText text={roleResponsibilities} className="text-sm text-slate-600 space-y-2" />
              </div>
            )}

            {roleRequirements && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Requirements</h3>
                <FormattedText text={roleRequirements} className="text-sm text-slate-600 space-y-2" />
              </div>
            )}

            {rolePreferredSkills && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Preferred Skills</h3>
                <FormattedText text={rolePreferredSkills} className="text-sm text-slate-600 space-y-2" />
              </div>
            )}

            {roleBenefits && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Benefits</h3>
                <FormattedText text={roleBenefits} className="text-sm text-slate-600 space-y-2" />
              </div>
            )}

            {/* Decision Box */}
            {!alreadyResponded && (
              <div className="mt-6 rounded-xl border-2 border-slate-200 bg-slate-50 p-5 space-y-4">
                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="agree-read"
                    checked={agreedRead}
                    onCheckedChange={(c) => setAgreedRead(Boolean(c))}
                    className="mt-0.5"
                  />
                  <Label htmlFor="agree-read" className="text-sm font-medium text-slate-800 leading-snug cursor-pointer">
                    I confirm that I have carefully read and understood the role description, responsibilities, requirements, schedule, location, and terms above.
                  </Label>
                </div>

                {showDeclineBox && (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <Label htmlFor="decline-note" className="text-xs font-semibold text-slate-700">
                      Optional: Let us know why you don&apos;t want to join (e.g., schedule conflict, location, etc.)
                    </Label>
                    <Textarea
                      id="decline-note"
                      value={declineNote}
                      onChange={(e) => setDeclineNote(e.target.value)}
                      placeholder="Optional reason..."
                      rows={2}
                      className="bg-white text-sm"
                    />
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <Button
                    type="button"
                    disabled={submitting || !agreedRead}
                    onClick={() => handleDecision('confirmed')}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white h-11 font-semibold"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                    Yes, I Want to Join &amp; Proceed
                  </Button>

                  {!showDeclineBox ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submitting}
                      onClick={() => setShowDeclineBox(true)}
                      className="sm:w-auto border-rose-300 text-rose-700 hover:bg-rose-50 h-11 font-semibold"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      No, I Don&apos;t Want to Join
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={submitting}
                      onClick={() => handleDecision('declined')}
                      className="sm:w-auto h-11 font-semibold"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <XCircle className="h-4 w-4 mr-2" />}
                      Confirm: Don&apos;t Want to Join
                    </Button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
