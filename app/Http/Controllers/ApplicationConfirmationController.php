<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\ApplicationResponse;
use App\Models\Department;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

class ApplicationConfirmationController extends Controller
{
    private function generateToken(Application $app): string
    {
        do {
            $token = Str::random(12);
        } while (Application::where('confirmation_token', $token)->exists());

        $app->confirmation_token = $token;
        return $token;
    }

    private function verifyToken(?string $token): ?Application
    {
        if (!$token) {
            return null;
        }

        // Short token lookup
        $app = Application::where('confirmation_token', $token)->first();
        if ($app) {
            return $app;
        }

        // Legacy HMAC token fallback
        if (!str_contains($token, '.')) {
            return null;
        }

        [$encoded, $sig] = explode('.', $token, 2);
        $expectedSig = hash_hmac('sha256', $encoded, config('app.key'));

        if (!hash_equals($expectedSig, $sig)) {
            return null;
        }

        $b64 = strtr($encoded, '-_', '+/');
        $pad = strlen($b64) % 4;
        if ($pad) {
            $b64 .= str_repeat('=', 4 - $pad);
        }

        $data = json_decode(base64_decode($b64), true);
        if (!is_array($data) || empty($data['id']) || empty($data['email']) || ($data['purpose'] ?? '') !== 'confirmation') {
            return null;
        }

        return Application::where('id', $data['id'])
            ->where('applicant_email', $data['email'])
            ->first();
    }

    public function sendLinks(Request $request)
    {
        $user = Auth::user();
        if (!$user || !$user->roles()->where('role', 'admin')->exists()) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        $ids = $request->input('application_ids', []);
        if (!is_array($ids) || empty($ids)) {
            return response()->json(['error' => 'No applications selected'], 422);
        }

        $sendEmail = (bool) $request->input('send_email', true);
        $sendSms = (bool) $request->input('send_sms', true);
        $subjectTemplate = $request->input('subject', 'Action Required: Confirm Your Interest in {{form_title}} ({{department_name}})');
        $emailBodyTemplate = $request->input('email_body', '');
        $smsBodyTemplate = $request->input('sms_body', '');

        $applications = Application::with(['form.department', 'department'])->whereIn('id', $ids)->get();
        $edgeController = app(EdgeFunctionCompatController::class);

        $sentCount = 0;
        $failedCount = 0;

        foreach ($applications as $app) {
            $form = $app->form;
            if (!$form) {
                $failedCount++;
                continue;
            }

            $token = $this->generateToken($app);
            $confirmationUrl = url("/c/{$token}");
            $deptName = $app->department?->name ?? $form->department?->name ?? 'General';

            $vars = [
                'applicant_name' => $app->applicant_name,
                'form_title' => $form->title,
                'department_name' => $deptName,
                'confirmation_url' => $confirmationUrl,
            ];

            $replaceVars = function (string $tpl) use ($vars): string {
                foreach ($vars as $k => $v) {
                    $tpl = str_replace('{{' . $k . '}}', $v, $tpl);
                }
                return $tpl;
            };

            $cleanEmailBody = preg_replace('/<!--\s*TEMPLATE_JSON:[\s\S]*?-->/', '', $emailBodyTemplate);

            try {
                $subReq = Request::create('/api/supabase-compat/functions/send-notification', 'POST', [
                    'template_key' => 'custom_broadcast',
                    'recipient_email' => $sendEmail ? $app->applicant_email : null,
                    'recipient_phone' => $sendSms ? $app->applicant_phone : null,
                    'subject' => $replaceVars($subjectTemplate),
                    'body' => $sendEmail ? $replaceVars(trim((string) $cleanEmailBody)) : '',
                    'sms_body' => $sendSms ? $replaceVars($smsBodyTemplate) : '',
                    'campaign_name' => 'Application Role Confirmation',
                    'data' => $vars,
                ]);

                $edgeController->invoke($subReq, 'send-notification');

                $app->confirmation_status = 'pending';
                $app->confirmation_sent_at = now();
                $app->confirmation_responded_at = null;
                $app->confirmation_note = null;
                $app->save();

                $sentCount++;
            } catch (\Throwable $e) {
                $failedCount++;
            }
        }

        return response()->json([
            'success' => true,
            'sent_count' => $sentCount,
            'failed_count' => $failedCount,
        ]);
    }

    public function load(Request $request)
    {
        $token = $request->query('token');
        $app = $this->verifyToken($token);

        if (!$app) {
            return response()->json(['error' => 'Invalid or expired confirmation link.'], 404);
        }

        $app->load(['form.department', 'department']);
        $form = $app->form;

        if (!$form) {
            return response()->json(['error' => 'Associated form could not be found.'], 404);
        }

        $departments = [];
        if ($form->is_multi_department) {
            $deptQuery = Department::query()->select(['id', 'name'])->orderBy('name');
            if (is_array($form->allowed_departments) && count($form->allowed_departments) > 0) {
                $deptQuery->whereIn('id', $form->allowed_departments);
            }
            $departments = $deptQuery->get();
        }

        $deptName = $app->department?->name ?? $form->department?->name ?? null;

        $selectedResponses = [];
        $confFieldIds = $form->seo_meta['confirmation_field_ids'] ?? [];
        if (is_array($confFieldIds) && count($confFieldIds) > 0) {
            $respRows = ApplicationResponse::with('formField')
                ->where('application_id', $app->id)
                ->whereIn('field_id', $confFieldIds)
                ->get()
                ->keyBy('field_id');

            foreach ($confFieldIds as $fid) {
                $row = $respRows->get($fid);
                if (!$row || !$row->formField) {
                    continue;
                }
                $rawVal = $row->response_value ?? $row->file_url ?? '';
                if ($rawVal === '') {
                    continue;
                }
                $decoded = json_decode($rawVal, true);
                $displayVal = is_array($decoded) ? implode(', ', $decoded) : $rawVal;

                $selectedResponses[] = [
                    'field_id' => $fid,
                    'label' => $row->formField->label,
                    'value' => $displayVal,
                ];
            }
        }

        return response()->json([
            'application' => [
                'id' => $app->id,
                'applicant_name' => $app->applicant_name,
                'applicant_email' => $app->applicant_email,
                'department_id' => $app->department_id,
                'department_name' => $deptName,
                'confirmation_status' => $app->confirmation_status,
                'confirmation_sent_at' => $app->confirmation_sent_at?->toIso8601String(),
                'confirmation_responded_at' => $app->confirmation_responded_at?->toIso8601String(),
                'confirmation_note' => $app->confirmation_note,
            ],
            'form' => $form,
            'departments' => $departments,
            'selected_responses' => $selectedResponses,
        ]);
    }

    public function submit(Request $request)
    {
        $token = $request->input('token');
        $app = $this->verifyToken($token);

        if (!$app) {
            return response()->json(['error' => 'Invalid or expired confirmation link.'], 404);
        }

        $decision = $request->input('decision');
        if (!in_array($decision, ['confirmed', 'declined'], true)) {
            return response()->json(['error' => 'Invalid decision.'], 422);
        }

        if (in_array($app->confirmation_status, ['confirmed', 'declined'], true)) {
            return response()->json([
                'success' => true,
                'already_responded' => true,
                'confirmation_status' => $app->confirmation_status,
                'confirmation_responded_at' => $app->confirmation_responded_at?->toIso8601String(),
                'confirmation_note' => $app->confirmation_note,
            ]);
        }

        $note = trim((string) $request->input('note', ''));
        $departmentId = $request->input('department_id');

        if (!$app->department_id && $departmentId && Department::where('id', $departmentId)->exists()) {
            $app->department_id = $departmentId;
        }

        $app->confirmation_status = $decision;
        $app->confirmation_responded_at = now();
        $app->confirmation_note = $note !== '' ? mb_substr($note, 0, 500) : null;
        $app->save();

        return response()->json([
            'success' => true,
            'already_responded' => false,
            'confirmation_status' => $app->confirmation_status,
            'confirmation_responded_at' => $app->confirmation_responded_at?->toIso8601String(),
            'confirmation_note' => $app->confirmation_note,
        ]);
    }
}
