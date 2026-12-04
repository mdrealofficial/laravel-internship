<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $blocks = [
            [
                'id' => 'conf-header',
                'type' => 'header',
                'properties' => [
                    'title' => 'Confirm Your Interest',
                    'subtitle' => '{{form_title}} • {{department_name}}',
                    'bgColor' => '#4f46e5',
                    'textColor' => '#ffffff',
                ],
            ],
            [
                'id' => 'conf-text-1',
                'type' => 'text',
                'content' => "Dear {{applicant_name}},\n\nThank you for applying to \"{{form_title}}\" ({{department_name}}).\n\nBefore we proceed to the next stage of selection, please review the complete role description, responsibilities, schedule, requirements, and terms by clicking the button below, and confirm whether you would like to continue.",
                'properties' => [
                    'align' => 'left',
                    'fontSize' => '16px',
                    'color' => '#374151',
                    'bgColor' => 'transparent',
                    'padding' => '24px 24px 12px 24px',
                ],
            ],
            [
                'id' => 'conf-button',
                'type' => 'button',
                'properties' => [
                    'label' => 'Review & Confirm Role',
                    'url' => '{{confirmation_url}}',
                    'align' => 'center',
                    'bgColor' => '#059669',
                    'textColor' => '#ffffff',
                    'borderRadius' => '6px',
                    'padding' => '16px 24px',
                    'size' => 'sm',
                    'btnPadding' => '8px 18px',
                    'btnFontSize' => '13px',
                ],
            ],
            [
                'id' => 'conf-text-2',
                'type' => 'text',
                'content' => "Please submit your confirmation (Yes or No) at your earliest convenience.\n\nBest regards,\n{{company_name}} Team",
                'properties' => [
                    'align' => 'left',
                    'fontSize' => '14px',
                    'color' => '#6b7280',
                    'bgColor' => 'transparent',
                    'padding' => '12px 24px 24px 24px',
                ],
            ],
            [
                'id' => 'conf-divider',
                'type' => 'divider',
                'properties' => [
                    'thickness' => '1px',
                    'color' => '#e5e7eb',
                    'spacing' => '12px 0',
                    'bgColor' => 'transparent',
                ],
            ],
            [
                'id' => 'conf-footer',
                'type' => 'footer',
                'properties' => new \stdClass(),
            ],
        ];

        $jsonComment = '<!-- TEMPLATE_JSON: ' . json_encode(['blocks' => $blocks]) . ' -->';

        $html = <<<'HTML'
<div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb;">
  <div style="background-color: #4f46e5; padding: 32px 24px; text-align: center; border-bottom: 1px solid #e5e7eb;">
    <h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #ffffff;">Confirm Your Interest</h1>
    <p style="margin: 8px 0 0 0; font-size: 14px; color: #ffffff; opacity: 0.8;">{{form_title}} • {{department_name}}</p>
  </div>
  <div style="padding: 24px 24px 12px 24px; text-align: left; color: #374151; font-size: 16px; line-height: 1.6; background-color: transparent;">
    Dear {{applicant_name}},<br><br>Thank you for applying to "{{form_title}}" ({{department_name}}).<br><br>Before we proceed to the next stage of selection, please review the complete role description, responsibilities, schedule, requirements, and terms by clicking the button below, and confirm whether you would like to continue.
  </div>
  <div style="padding: 16px 24px; text-align: center; background-color: transparent;">
    <a href="{{confirmation_url}}" style="display: inline-block; padding: 8px 18px; background-color: #059669; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 13px; border-radius: 6px;" target="_blank">Review &amp; Confirm Role</a>
  </div>
  <div style="padding: 12px 24px 24px 24px; text-align: left; color: #6b7280; font-size: 14px; line-height: 1.6; background-color: transparent;">
    Please submit your confirmation (Yes or No) at your earliest convenience.<br><br>Best regards,<br>{{company_name}} Team
  </div>
  <div style="padding: 0 24px; background-color: transparent;">
    <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 12px 0;" />
  </div>
  {{email_footer}}
</div>
HTML;

        DB::table('notification_templates')
            ->where('template_key', 'application_confirmation_request')
            ->where('template_type', 'email')
            ->update([
                'body_template' => $html . "\n" . $jsonComment,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // Keep template intact
    }
};
