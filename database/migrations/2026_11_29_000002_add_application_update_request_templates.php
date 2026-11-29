<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        $emailExists = DB::table('notification_templates')
            ->where('template_key', 'application_update_request')
            ->where('template_type', 'email')
            ->exists();

        if (!$emailExists) {
            DB::table('notification_templates')->insert([
                'id' => (string) Str::uuid(),
                'name' => 'Application Update Request',
                'template_key' => 'application_update_request',
                'template_type' => 'email',
                'subject' => 'Action Required: Please Complete Missing Info for {{form_title}}',
                'body_template' => "Dear {{applicant_name}},\n\nDue to a temporary technical issue during a form update, some of your responses for \"{{form_title}}\" were not saved properly. Your uploaded files (such as your photo, CV, and certificates) are safely preserved.\n\nPlease click the personal link below to quickly fill in any missing fields (your existing data is already pre-filled):\n\n{{update_url}}\n\nWe sincerely apologize for the inconvenience and appreciate your quick response.\n\nBest regards,\n{{company_name}} Team",
                'is_enabled' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $smsExists = DB::table('notification_templates')
            ->where('template_key', 'application_update_request')
            ->where('template_type', 'sms')
            ->exists();

        if (!$smsExists) {
            DB::table('notification_templates')->insert([
                'id' => (string) Str::uuid(),
                'name' => 'Application Update Request',
                'template_key' => 'application_update_request',
                'template_type' => 'sms',
                'subject' => null,
                'body_template' => "Dear {{applicant_name}}, due to a temporary technical issue, please complete your missing info for {{form_title}} using this link: {{update_url}}",
                'is_enabled' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        DB::table('notification_templates')
            ->where('template_key', 'application_update_request')
            ->delete();
    }
};
