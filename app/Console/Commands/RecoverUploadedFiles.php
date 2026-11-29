<?php

namespace App\Console\Commands;

use App\Models\Application;
use App\Models\ApplicationResponse;
use App\Models\FormField;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class RecoverUploadedFiles extends Command
{
    protected $signature = 'app:recover-uploaded-files
                            {--dry-run : Preview matched files without writing to database}
                            {--base-url= : Base URL for storage-asset links (defaults to APP_URL)}
                            {--window=25 : Max minutes between file upload and application submission}';

    protected $description = 'Recover orphaned uploaded files on disk and re-link them to applications based on upload timestamps';

    public function handle(): int
    {
        $dir = storage_path('app/public/company-assets/applications');
        if (!File::isDirectory($dir)) {
            $this->error("Directory not found: {$dir}");
            return self::FAILURE;
        }

        $baseUrl = rtrim($this->option('base-url') ?: config('app.url'), '/');
        $windowMinutes = max(1, (int) $this->option('window'));
        $dryRun = (bool) $this->option('dry-run');

        $diskFiles = collect(File::files($dir))
            ->map(function ($file) {
                $name = $file->getFilename();
                $tsSeconds = null;

                if (preg_match('/^(\d{13})-/', $name, $m)) {
                    $tsSeconds = (int) floor(((int) $m[1]) / 1000);
                } elseif (preg_match('/^(\d{10})-/', $name, $m)) {
                    $tsSeconds = (int) $m[1];
                } else {
                    $tsSeconds = $file->getMTime();
                }

                return [
                    'filename' => $name,
                    'uploaded_at' => Carbon::createFromTimestamp($tsSeconds),
                    'ext' => strtolower($file->getExtension()),
                ];
            })
            ->sortBy(fn ($f) => $f['uploaded_at']->timestamp)
            ->values();

        if ($diskFiles->isEmpty()) {
            $this->info('No uploaded files found in storage.');
            return self::SUCCESS;
        }

        $this->info("Found {$diskFiles->count()} files on disk.");

        $applications = Application::orderBy('created_at', 'asc')->get();
        if ($applications->isEmpty()) {
            $this->info('No applications found in database.');
            return self::SUCCESS;
        }

        // Group files to the closest application submitted right after upload
        $appFilesMap = [];
        foreach ($diskFiles as $file) {
            $uploadTime = $file['uploaded_at'];
            $bestApp = null;
            $bestDiff = PHP_INT_MAX;

            foreach ($applications as $app) {
                if (!$app->created_at) continue;
                $diffSeconds = $app->created_at->timestamp - $uploadTime->timestamp;

                // File must be uploaded before (or within 10s of) submission, and within windowMinutes
                if ($diffSeconds >= -10 && $diffSeconds <= ($windowMinutes * 60)) {
                    if ($diffSeconds < $bestDiff) {
                        $bestDiff = $diffSeconds;
                        $bestApp = $app;
                    }
                }
            }

            if ($bestApp) {
                $appFilesMap[$bestApp->id][] = $file;
            }
        }

        $rowsToShow = [];
        $recoveredCount = 0;

        foreach ($applications as $app) {
            $matchedFiles = $appFilesMap[$app->id] ?? [];
            if (empty($matchedFiles)) continue;

            $fileFields = FormField::where('form_id', $app->form_id)
                ->where('field_type', 'file')
                ->orderBy('display_order')
                ->get();

            if ($fileFields->isEmpty()) continue;

            // Skip fields that already have a response
            $existingFieldIds = ApplicationResponse::where('application_id', $app->id)
                ->whereNotNull('file_url')
                ->pluck('field_id')
                ->all();

            $availableFields = $fileFields->reject(fn ($f) => in_array($f->id, $existingFieldIds, true))->values();
            if ($availableFields->isEmpty()) continue;

            $assignedFieldIds = [];
            $unassignedFiles = [];

            // Pass 1: Match by filename keywords
            foreach ($matchedFiles as $file) {
                $fnameLower = strtolower($file['filename']);
                $matchedField = null;

                foreach ($availableFields as $field) {
                    if (in_array($field->id, $assignedFieldIds, true)) continue;
                    $labelLower = strtolower($field->label);

                    if (str_contains($labelLower, 'photo') && preg_match('/photo|pic|img|portrait|selfie|passport|\.(jpg|jpeg|png|webp)$/', $fnameLower)) {
                        $matchedField = $field;
                        break;
                    }
                    if ((str_contains($labelLower, 'resume') || str_contains($labelLower, 'cover') || str_contains($labelLower, 'cv')) && preg_match('/cv|resume|cover/', $fnameLower)) {
                        $matchedField = $field;
                        break;
                    }
                    if (str_contains($labelLower, 'nid') && preg_match('/nid|national/', $fnameLower)) {
                        $matchedField = $field;
                        break;
                    }
                    if ((str_contains($labelLower, 'cert') || str_contains($labelLower, 'edu')) && preg_match('/cert|ssc|hsc|edu|degree|transcript|marksheet/', $fnameLower)) {
                        $matchedField = $field;
                        break;
                    }
                }

                if ($matchedField) {
                    $assignedFieldIds[] = $matchedField->id;
                    $url = "{$baseUrl}/storage-asset/company-assets/applications/{$file['filename']}";
                    $rowsToShow[] = [$app->applicant_name, $app->created_at->format('Y-m-d H:i'), $matchedField->label, $file['filename']];

                    if (!$dryRun) {
                        ApplicationResponse::updateOrCreate(
                            ['application_id' => $app->id, 'field_id' => $matchedField->id],
                            ['response_value' => $url, 'file_url' => $url, 'created_at' => $app->created_at]
                        );
                    }
                    $recoveredCount++;
                } else {
                    $unassignedFiles[] = $file;
                }
            }

            // Pass 2: Assign remaining files in order to remaining empty file fields
            $remainingFields = $availableFields->reject(fn ($f) => in_array($f->id, $assignedFieldIds, true))->values();
            foreach ($unassignedFiles as $idx => $file) {
                if (!isset($remainingFields[$idx])) break;
                $field = $remainingFields[$idx];
                $url = "{$baseUrl}/storage-asset/company-assets/applications/{$file['filename']}";
                $rowsToShow[] = [$app->applicant_name, $app->created_at->format('Y-m-d H:i'), $field->label, $file['filename']];

                if (!$dryRun) {
                    ApplicationResponse::updateOrCreate(
                        ['application_id' => $app->id, 'field_id' => $field->id],
                        ['response_value' => $url, 'file_url' => $url, 'created_at' => $app->created_at]
                    );
                }
                $recoveredCount++;
            }
        }

        if (empty($rowsToShow)) {
            $this->warn('No matching orphaned files found to recover.');
            return self::SUCCESS;
        }

        $this->table(['Applicant', 'Applied At', 'Matched Field', 'Filename'], $rowsToShow);

        if ($dryRun) {
            $this->info("[DRY RUN] {$recoveredCount} file(s) would be linked. Run without --dry-run to apply.");
        } else {
            $this->info("Successfully recovered and linked {$recoveredCount} file(s)!");
        }

        return self::SUCCESS;
    }
}
