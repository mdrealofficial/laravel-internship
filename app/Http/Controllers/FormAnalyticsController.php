<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\ApplicationForm;
use App\Models\FormVisit;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;

class FormAnalyticsController extends Controller
{
    public function track(Request $request)
    {
        if (!Schema::hasTable('form_visits')) {
            return response()->json(['tracked' => false, 'reason' => 'table_missing']);
        }

        $formId = $request->input('form_id');
        if (!$formId || !ApplicationForm::where('id', $formId)->exists()) {
            return response()->json(['tracked' => false], 404);
        }

        $ip = $this->getClientIp($request);
        $ua = $request->userAgent() ?? '';
        $visitorHash = hash('sha256', "{$ip}|{$ua}");

        // Avoid duplicate tracking on React StrictMode double-mount (within 10 seconds)
        $recentDuplicate = FormVisit::where('form_id', $formId)
            ->where('visitor_hash', $visitorHash)
            ->where('visited_at', '>=', now()->subSeconds(10))
            ->exists();

        if ($recentDuplicate) {
            return response()->json(['tracked' => true, 'deduped' => true]);
        }

        $parsedUa = $this->parseUserAgent($ua);
        $geo = $this->resolveArea($ip, $request->input('timezone'));

        $referrer = $request->input('referrer');
        if ($referrer) {
            $parsedRef = parse_url($referrer, PHP_URL_HOST);
            $referrer = $parsedRef ?: substr($referrer, 0, 250);
        }

        FormVisit::create([
            'form_id' => $formId,
            'visitor_hash' => $visitorHash,
            'ip_address' => $ip,
            'device_type' => $parsedUa['device_type'],
            'os' => $parsedUa['os'],
            'browser' => $parsedUa['browser'],
            'country' => $geo['country'],
            'region' => $geo['region'],
            'city' => $geo['city'],
            'area' => $geo['area'],
            'referrer' => $referrer ?: 'Direct',
            'visited_at' => now(),
        ]);

        return response()->json(['tracked' => true]);
    }

    public function stats(Request $request)
    {
        $user = Auth::user();
        if (!$user || !$user->roles()->where('role', 'admin')->exists()) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        if (!Schema::hasTable('form_visits')) {
            return response()->json([
                'migration_required' => true,
                'total_visits' => 0,
                'unique_visitors' => 0,
                'avg_frequency' => 0,
                'submissions_count' => 0,
                'conversion_rate' => 0,
                'timeline' => [],
                'devices' => [],
                'operating_systems' => [],
                'browsers' => [],
                'areas' => [],
                'frequency_distribution' => [],
                'recent_visits' => [],
            ]);
        }

        $formId = $request->query('form_id');
        if (!$formId) {
            return response()->json(['error' => 'form_id is required'], 422);
        }

        $range = $request->query('range', '30d');
        $fromParam = $request->query('from');
        $toParam = $request->query('to');

        $startDate = null;
        $endDate = now();

        if ($range === '24h') {
            $startDate = now()->subHours(24);
        } elseif ($range === '7d') {
            $startDate = now()->subDays(6)->startOfDay();
        } elseif ($range === '30d') {
            $startDate = now()->subDays(29)->startOfDay();
        } elseif ($range === '90d') {
            $startDate = now()->subDays(89)->startOfDay();
        } elseif ($range === 'custom' && $fromParam) {
            $startDate = Carbon::parse($fromParam)->startOfDay();
            if ($toParam) {
                $endDate = Carbon::parse($toParam)->endOfDay();
            }
        }

        $visitsQuery = FormVisit::where('form_id', $formId);
        $appsQuery = Application::where('form_id', $formId);

        if ($startDate) {
            $visitsQuery->whereBetween('visited_at', [$startDate, $endDate]);
            $appsQuery->whereBetween('created_at', [$startDate, $endDate]);
        }

        $visits = $visitsQuery->orderBy('visited_at', 'desc')->get();
        $submissionsCount = $appsQuery->count();

        $totalVisits = $visits->count();
        $uniqueVisitors = $visits->pluck('visitor_hash')->unique()->count();
        $avgFrequency = $uniqueVisitors > 0 ? round($totalVisits / $uniqueVisitors, 2) : 0;
        $conversionRate = $uniqueVisitors > 0 ? round(($submissionsCount / $uniqueVisitors) * 100, 1) : 0;

        // Timeline (hourly for 24h, daily otherwise)
        $timeline = [];
        if ($range === '24h') {
            $buckets = [];
            for ($i = 23; $i >= 0; $i--) {
                $hour = now()->subHours($i);
                $key = $hour->format('Y-m-d H');
                $buckets[$key] = [
                    'label' => $hour->format('H:00'),
                    'visits' => 0,
                    'hashes' => [],
                ];
            }
            foreach ($visits as $v) {
                $key = Carbon::parse($v->visited_at)->format('Y-m-d H');
                if (isset($buckets[$key])) {
                    $buckets[$key]['visits']++;
                    $buckets[$key]['hashes'][$v->visitor_hash] = true;
                }
            }
            foreach ($buckets as $b) {
                $timeline[] = [
                    'label' => $b['label'],
                    'visits' => $b['visits'],
                    'unique_visitors' => count($b['hashes']),
                ];
            }
        } else {
            $grouped = $visits->groupBy(fn ($v) => Carbon::parse($v->visited_at)->format('Y-m-d'));
            $sortedDates = $grouped->keys()->sort()->values();

            // Fill date gaps for 7d / 30d
            if ($startDate && in_array($range, ['7d', '30d'], true)) {
                $cursor = $startDate->copy();
                while ($cursor->lte($endDate)) {
                    $dKey = $cursor->format('Y-m-d');
                    $dayVisits = $grouped->get($dKey, collect());
                    $timeline[] = [
                        'label' => $cursor->format('M d'),
                        'visits' => $dayVisits->count(),
                        'unique_visitors' => $dayVisits->pluck('visitor_hash')->unique()->count(),
                    ];
                    $cursor->addDay();
                }
            } else {
                foreach ($sortedDates as $dKey) {
                    $dayVisits = $grouped->get($dKey);
                    $timeline[] = [
                        'label' => Carbon::parse($dKey)->format('M d'),
                        'visits' => $dayVisits->count(),
                        'unique_visitors' => $dayVisits->pluck('visitor_hash')->unique()->count(),
                    ];
                }
            }
        }

        // Helper for percentage breakdown
        $buildBreakdown = function ($key) use ($visits, $totalVisits) {
            if ($totalVisits === 0) return [];
            return $visits->groupBy(fn ($v) => $v->{$key} ?: 'Unknown')
                ->map(function ($items, $name) use ($totalVisits) {
                    $count = $items->count();
                    return [
                        'name' => $name,
                        'count' => $count,
                        'percentage' => round(($count / $totalVisits) * 100, 1),
                    ];
                })
                ->sortByDesc('count')
                ->values()
                ->all();
        };

        // Visitor frequency distribution
        $freqCounts = $visits->groupBy('visitor_hash')->map->count();
        $freqBuckets = [
            '1 visit' => 0,
            '2 visits' => 0,
            '3-5 visits' => 0,
            '6+ visits' => 0,
        ];
        foreach ($freqCounts as $cnt) {
            if ($cnt === 1) $freqBuckets['1 visit']++;
            elseif ($cnt === 2) $freqBuckets['2 visits']++;
            elseif ($cnt <= 5) $freqBuckets['3-5 visits']++;
            else $freqBuckets['6+ visits']++;
        }
        $frequencyDistribution = [];
        foreach ($freqBuckets as $bucket => $count) {
            $frequencyDistribution[] = [
                'bucket' => $bucket,
                'visitors' => $count,
                'percentage' => $uniqueVisitors > 0 ? round(($count / $uniqueVisitors) * 100, 1) : 0,
            ];
        }

        $recentVisits = $visits->take(25)->map(fn ($v) => [
            'id' => $v->id,
            'visited_at' => $v->visited_at?->toIso8601String(),
            'area' => $v->area ?: 'Unknown',
            'device_type' => $v->device_type,
            'os' => $v->os,
            'browser' => $v->browser,
            'referrer' => $v->referrer ?: 'Direct',
        ])->values();

        return response()->json([
            'total_visits' => $totalVisits,
            'unique_visitors' => $uniqueVisitors,
            'avg_frequency' => $avgFrequency,
            'submissions_count' => $submissionsCount,
            'conversion_rate' => $conversionRate,
            'timeline' => $timeline,
            'devices' => $buildBreakdown('device_type'),
            'operating_systems' => $buildBreakdown('os'),
            'browsers' => $buildBreakdown('browser'),
            'areas' => $buildBreakdown('area'),
            'frequency_distribution' => $frequencyDistribution,
            'recent_visits' => $recentVisits,
        ]);
    }

    private function getClientIp(Request $request): string
    {
        foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP'] as $header) {
            $val = $request->server($header);
            if ($val) {
                $parts = explode(',', $val);
                $ip = trim($parts[0]);
                if (filter_var($ip, FILTER_VALIDATE_IP)) {
                    return $ip;
                }
            }
        }
        return $request->ip() ?? '127.0.0.1';
    }

    private function parseUserAgent(string $ua): array
    {
        $device = 'Desktop';
        if (preg_match('/bot|crawl|spider|slurp|mediapartners/i', $ua)) {
            $device = 'Bot';
        } elseif (preg_match('/ipad|tablet|playbook|silk|(android(?!.*mobile))/i', $ua)) {
            $device = 'Tablet';
        } elseif (preg_match('/mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile/i', $ua)) {
            $device = 'Mobile';
        }

        $os = 'Other';
        if (preg_match('/windows nt/i', $ua)) $os = 'Windows';
        elseif (preg_match('/iphone|ipad|ipod/i', $ua)) $os = 'iOS';
        elseif (preg_match('/mac os x|macintosh/i', $ua)) $os = 'macOS';
        elseif (preg_match('/android/i', $ua)) $os = 'Android';
        elseif (preg_match('/linux/i', $ua)) $os = 'Linux';

        $browser = 'Other';
        if (preg_match('/edg/i', $ua)) $browser = 'Edge';
        elseif (preg_match('/opr|opera/i', $ua)) $browser = 'Opera';
        elseif (preg_match('/chrome|crios/i', $ua)) $browser = 'Chrome';
        elseif (preg_match('/firefox|fxios/i', $ua)) $browser = 'Firefox';
        elseif (preg_match('/safari/i', $ua)) $browser = 'Safari';

        return [
            'device_type' => $device,
            'os' => $os,
            'browser' => $browser,
        ];
    }

    private function resolveArea(string $ip, ?string $timezone): array
    {
        $isPrivate = !filter_var(
            $ip,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
        );

        if (!$isPrivate) {
            $geo = Cache::remember("ip_geo_{$ip}", 86400, function () use ($ip) {
                try {
                    $res = Http::timeout(2)->get("http://ip-api.com/json/{$ip}?fields=status,country,regionName,city");
                    if ($res->successful() && ($res->json('status') === 'success')) {
                        return $res->json();
                    }
                } catch (\Throwable $e) {
                    // Ignore network timeout
                }
                return null;
            });

            if (is_array($geo)) {
                $city = $geo['city'] ?? null;
                $region = $geo['regionName'] ?? null;
                $country = $geo['country'] ?? null;
                $parts = array_filter([$city ?: $region, $country]);
                return [
                    'country' => $country,
                    'region' => $region,
                    'city' => $city,
                    'area' => count($parts) ? implode(', ', $parts) : 'Unknown',
                ];
            }
        }

        if ($timezone && str_contains($timezone, '/')) {
            $parts = explode('/', $timezone);
            $city = str_replace('_', ' ', end($parts));
            return [
                'country' => $parts[0],
                'region' => null,
                'city' => $city,
                'area' => "{$city} ({$parts[0]})",
            ];
        }

        return [
            'country' => null,
            'region' => null,
            'city' => null,
            'area' => 'Unknown',
        ];
    }
}
