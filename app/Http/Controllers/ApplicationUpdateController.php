<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\ApplicationForm;
use App\Models\ApplicationResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ApplicationUpdateController extends Controller
{
    private function generateToken(Application $app): string
    {
        $payload = json_encode([
            'id' => $app->id,
            'email' => $app->applicant_email,
        ]);
        $encoded = rtrim(strtr(base64_encode($payload), '+/', '-_'), '=');
        $sig = hash_hmac('sha256', $encoded, config('app.key'));
        return "{$encoded}.{$sig}";
    }

    private function verifyToken(?string $token): ?Application
    {
        if (!$token || !str_contains($token, '.')) {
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
        if (!is_array($data) || empty($data['id']) || empty($data['email'])) {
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
        $subjectTemplate = $request->input('subject', 'Action Required: Please Complete Your Application for {{form_title}}');
        $emailBodyTemplate = $request->input('email_body', '');
        $smsBodyTemplate = $request->input('sms_body', '');

        $applications = Application::with('form')->whereIn('id', $ids)->get();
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
            $path = $form->form_type === 'job'
                ? "/apply/job/{$form->slug}?update={$token}"
                : "/apply/{$form->slug}?update={$token}";
            $updateUrl = url($path);

            $vars = [
                'applicant_name' => $app->applicant_name,
                'form_title' => $form->title,
                'update_url' => $updateUrl,
            ];

            $replaceVars = function (string $tpl) use ($vars): string {
                foreach ($vars as $k => $v) {
                    $tpl = str_replace('{{' . $k . '}}', $v, $tpl);
                }
                return $tpl;
            };

            try {
                $subReq = Request::create('/api/supabase-compat/functions/send-notification', 'POST', [
                    'template_key' => 'custom_broadcast',
                    'recipient_email' => $sendEmail ? $app->applicant_email : null,
                    'recipient_phone' => $sendSms ? $app->applicant_phone : null,
                    'subject' => $replaceVars($subjectTemplate),
                    'body' => $sendEmail ? $replaceVars($emailBodyTemplate) : '',
                    'sms_body' => $sendSms ? $replaceVars($smsBodyTemplate) : '',
                    'campaign_name' => 'Application Update Request',
                    'data' => $vars,
                ]);

                $edgeController->invoke($subReq, 'send-notification');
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
            return response()->json(['error' => 'Invalid or expired update link.'], 404);
        }

        $responses = ApplicationResponse::where('application_id', $app->id)->get();
        $responseMap = [];
        foreach ($responses as $resp) {
            $val = $resp->file_url ?: $resp->response_value;
            if ($val !== null && $val !== '') {
                $responseMap[$resp->field_id] = $val;
            }
        }

        return response()->json([
            'application' => [
                'id' => $app->id,
                'form_id' => $app->form_id,
                'form_type' => $app->form_type,
                'department_id' => $app->department_id,
                'applicant_name' => $app->applicant_name,
                'applicant_email' => $app->applicant_email,
                'applicant_phone' => $app->applicant_phone,
            ],
            'responses' => $responseMap,
        ]);
    }

    public function submit(Request $request)
    {
        $token = $request->input('token');
        $app = $this->verifyToken($token);

        if (!$app) {
            return response()->json(['error' => 'Invalid or expired update link.'], 403);
        }

        $departmentId = $request->input('department_id');
        $skillScore = $request->input('skill_score');
        $responses = $request->input('responses', []);

        $updateData = [];
        if ($departmentId) {
            $updateData['department_id'] = $departmentId;
        }
        if ($skillScore !== null) {
            $updateData['skill_score'] = $skillScore;
        }
        if (!empty($updateData)) {
            $app->update($updateData);
        }

        if (is_array($responses)) {
            foreach ($responses as $item) {
                if (empty($item['field_id'])) continue;

                ApplicationResponse::updateOrCreate(
                    [
                        'application_id' => $app->id,
                        'field_id' => $item['field_id'],
                    ],
                    [
                        'response_value' => $item['response_value'] ?? null,
                        'file_url' => $item['file_url'] ?? null,
                        'created_at' => $app->created_at ?? now(),
                    ]
                );
            }
        }

        return response()->json(['success' => true]);
    }
}
