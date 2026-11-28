import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { format } from 'date-fns';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  ArrowLeft,
  Users,
  Eye,
  Repeat,
  TrendingUp,
  Monitor,
  Smartphone,
  Tablet,
  MapPin,
  Globe,
  Clock,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { ApplicationForm } from '@/types/database';
import { toast } from 'sonner';

interface BreakdownItem {
  name: string;
  count: number;
  percentage: number;
}

interface FormStatsResponse {
  migration_required?: boolean;
  total_visits: number;
  unique_visitors: number;
  avg_frequency: number;
  submissions_count: number;
  conversion_rate: number;
  timeline: Array<{ label: string; visits: number; unique_visitors: number }>;
  devices: BreakdownItem[];
  operating_systems: BreakdownItem[];
  browsers: BreakdownItem[];
  areas: BreakdownItem[];
  frequency_distribution: Array<{ bucket: string; visitors: number; percentage: number }>;
  recent_visits: Array<{
    id: string;
    visited_at: string;
    area: string;
    device_type: string;
    os: string;
    browser: string;
    referrer: string;
  }>;
}

export default function FormAnalytics() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [forms, setForms] = useState<ApplicationForm[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string>(id || '');
  const [timeRange, setTimeRange] = useState<string>('30d');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<FormStatsResponse | null>(null);

  useEffect(() => {
    fetchForms();
  }, []);

  useEffect(() => {
    if (id) {
      setSelectedFormId(id);
    }
  }, [id]);

  useEffect(() => {
    if (selectedFormId) {
      if (timeRange === 'custom' && !customFrom) return;
      fetchStats();
    }
  }, [selectedFormId, timeRange, customFrom, customTo]);

  const fetchForms = async () => {
    const { data } = await supabase
      .from('application_forms')
      .select('id, title, form_type, slug, batch_name')
      .order('created_at', { ascending: false });

    if (data && data.length > 0) {
      setForms(data);
      if (!selectedFormId) {
        setSelectedFormId(data[0].id);
      }
    }
  };

  const fetchStats = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {
        form_id: selectedFormId,
        range: timeRange,
      };
      if (timeRange === 'custom') {
        if (customFrom) params.from = customFrom;
        if (customTo) params.to = customTo;
      }

      const res = await axios.get<FormStatsResponse>('/api/analytics/form-stats', { params });
      setStats(res.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || 'Failed to load form analytics');
    } finally {
      setLoading(false);
    }
  };

  const currentForm = forms.find((f) => f.id === selectedFormId);

  const getDeviceIcon = (type: string) => {
    const lower = type.toLowerCase();
    if (lower === 'mobile') return <Smartphone className="h-4 w-4 text-indigo-600" />;
    if (lower === 'tablet') return <Tablet className="h-4 w-4 text-amber-600" />;
    return <Monitor className="h-4 w-4 text-slate-600" />;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Top Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/admin/forms')}
              className="rounded-lg"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Form Visitor Analytics</h1>
              <p className="text-sm text-muted-foreground">
                Analyze visitor count, device, area, and visit frequency by time
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              value={selectedFormId}
              onValueChange={(val) => {
                setSelectedFormId(val);
                navigate(`/admin/forms/${val}/analytics`, { replace: true });
              }}
            >
              <SelectTrigger className="w-64 bg-background">
                <SelectValue placeholder="Select a form" />
              </SelectTrigger>
              <SelectContent>
                {forms.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.title} ({f.form_type === 'job' ? 'Job' : 'Internship'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-44 bg-background">
                <SelectValue placeholder="Time range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24h">Last 24 Hours</SelectItem>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
                <SelectItem value="90d">Last 90 Days</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="custom">Custom Range</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" size="icon" onClick={fetchStats} disabled={loading} title="Refresh">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Custom Date Range Row */}
        {timeRange === 'custom' && (
          <Card className="border-slate-200">
            <CardContent className="pt-4 pb-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">From:</span>
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-9 w-44 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">To:</span>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-9 w-44 text-xs"
                />
              </div>
              <Button size="sm" onClick={fetchStats} disabled={!customFrom || loading}>
                Apply Filter
              </Button>
            </CardContent>
          </Card>
        )}

        {stats?.migration_required && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="pt-4 pb-4 flex items-center gap-3 text-amber-800 text-sm">
              <AlertTriangle className="h-5 w-5 flex-shrink-0" />
              <span>
                The <code className="font-mono font-semibold">form_visits</code> table is not created yet. Run{' '}
                <code className="font-mono font-semibold bg-amber-100 px-1.5 py-0.5 rounded">php artisan migrate</code>{' '}
                on your server to start recording visitor analytics.
              </span>
            </CardContent>
          </Card>
        )}

        {currentForm && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline">{currentForm.form_type === 'job' ? 'Job Form' : 'Internship Form'}</Badge>
            {currentForm.batch_name && <Badge variant="secondary">{currentForm.batch_name}</Badge>}
            <span>
              Public URL:{' '}
              <code className="text-foreground font-mono">
                {currentForm.form_type === 'job' ? `/apply/job/${currentForm.slug}` : `/apply/${currentForm.slug}`}
              </code>
            </span>
          </div>
        )}

        {loading && !stats ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : stats ? (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total Visits</CardTitle>
                  <Eye className="h-4 w-4 text-indigo-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.total_visits.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground mt-1">Total form page views</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Unique Visitors</CardTitle>
                  <Users className="h-4 w-4 text-emerald-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.unique_visitors.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground mt-1">Distinct visitors reached</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Visit Frequency</CardTitle>
                  <Repeat className="h-4 w-4 text-amber-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.avg_frequency}x</div>
                  <p className="text-xs text-muted-foreground mt-1">Avg. visits per visitor</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Submission Rate</CardTitle>
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.conversion_rate}%</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats.submissions_count} submitted application{stats.submissions_count === 1 ? '' : 's'}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Visits Over Time Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Visitor Frequency Over Time</CardTitle>
                <CardDescription>
                  Total visits vs unique visitors ({timeRange === '24h' ? 'Hourly' : 'Daily'})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {stats.timeline.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                    No visits recorded in this time range yet.
                  </div>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.timeline} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="visitsGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="uniqueGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#64748b" />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#64748b" />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="visits"
                          name="Total Visits"
                          stroke="#4f46e5"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#visitsGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="unique_visitors"
                          name="Unique Visitors"
                          stroke="#10b981"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#uniqueGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Devices, Areas, and Frequency Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Device Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-slate-500" />
                    Devices & Browsers
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Device Type</p>
                    {stats.devices.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No data</p>
                    ) : (
                      stats.devices.map((d) => (
                        <div key={d.name} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1.5 font-medium">
                              {getDeviceIcon(d.name)}
                              {d.name}
                            </span>
                            <span className="text-muted-foreground">
                              {d.count} ({d.percentage}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-600"
                              style={{ width: `${d.percentage}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2 pt-3 border-t">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Operating System</p>
                    {stats.operating_systems.slice(0, 5).map((os) => (
                      <div key={os.name} className="flex items-center justify-between text-xs">
                        <span className="font-medium">{os.name}</span>
                        <span className="text-muted-foreground">
                          {os.count} ({os.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 pt-3 border-t">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Browser</p>
                    {stats.browsers.slice(0, 5).map((b) => (
                      <div key={b.name} className="flex items-center justify-between text-xs">
                        <span className="font-medium">{b.name}</span>
                        <span className="text-muted-foreground">
                          {b.count} ({b.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Area / Location Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-slate-500" />
                    Visitor Areas
                  </CardTitle>
                  <CardDescription>Top cities and regions</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {stats.areas.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No area data recorded yet.</p>
                  ) : (
                    stats.areas.slice(0, 10).map((area) => (
                      <div key={area.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 font-medium truncate pr-2">
                            <Globe className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                            <span className="truncate">{area.name}</span>
                          </span>
                          <span className="text-muted-foreground flex-shrink-0">
                            {area.count} ({area.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${area.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Frequency Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Repeat className="h-4 w-4 text-slate-500" />
                    Visit Frequency
                  </CardTitle>
                  <CardDescription>How often each visitor returns</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  {stats.frequency_distribution.map((item) => (
                    <div key={item.bucket} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{item.bucket}</span>
                        <span className="text-muted-foreground">
                          {item.visitors} visitor{item.visitors === 1 ? '' : 's'} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Recent Visits Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-500" />
                  Recent Visitor Activity
                </CardTitle>
                <CardDescription>Latest 25 visits in the selected time period</CardDescription>
              </CardHeader>
              <CardContent>
                {stats.recent_visits.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No visits recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Time</TableHead>
                          <TableHead>Area</TableHead>
                          <TableHead>Device</TableHead>
                          <TableHead>OS / Browser</TableHead>
                          <TableHead>Source</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {stats.recent_visits.map((v) => (
                          <TableRow key={v.id}>
                            <TableCell className="text-xs whitespace-nowrap">
                              {v.visited_at ? format(new Date(v.visited_at), 'MMM d, yyyy HH:mm') : '—'}
                            </TableCell>
                            <TableCell className="text-xs font-medium">{v.area}</TableCell>
                            <TableCell className="text-xs">
                              <span className="inline-flex items-center gap-1.5">
                                {getDeviceIcon(v.device_type)}
                                {v.device_type}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {v.os} • {v.browser}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{v.referrer}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
