<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            if (!Schema::hasColumn('applications', 'confirmation_status')) {
                $table->string('confirmation_status', 32)->nullable()->after('delivery_status');
            }
            if (!Schema::hasColumn('applications', 'confirmation_sent_at')) {
                $table->timestamp('confirmation_sent_at')->nullable()->after('confirmation_status');
            }
            if (!Schema::hasColumn('applications', 'confirmation_responded_at')) {
                $table->timestamp('confirmation_responded_at')->nullable()->after('confirmation_sent_at');
            }
            if (!Schema::hasColumn('applications', 'confirmation_note')) {
                $table->text('confirmation_note')->nullable()->after('confirmation_responded_at');
            }
        });

        $now = now();

        $emailExists = DB::table('notification_templates')
            ->where('template_key', 'application_confirmation_request')
            ->where('template_type', 'email')
            ->exists();

        if (!$emailExists) {
            DB::table('notification_templates')->insert([
                'id' => (string) Str::uuid(),
                'name' => 'Application Role Confirmation',
                'template_key' => 'application_confirmation_request',
                'template_type' => 'email',
                'subject' => 'Action Required: Confirm Your Interest in {{form_title}} ({{department_name}})',
                'body_template' => "Dear {{applicant_name}},\n\nThank you for applying to \"{{form_title}}\" ({{department_name}}).\n\nBefore we proceed to the next stage of selection, please review the complete role description, schedule, requirements, and terms using your personal link below and confirm whether you would like to continue:\n\n{{confirmation_url}}\n\nPlease open the link and submit your confirmation (Yes or No) at your earliest convenience.\n\nBest regards,\n{{company_name}} Team",
                'is_enabled' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $smsExists = DB::table('notification_templates')
            ->where('template_key', 'application_confirmation_request')
            ->where('template_type', 'sms')
            ->exists();

        if (!$smsExists) {
            DB::table('notification_templates')->insert([
                'id' => (string) Str::uuid(),
                'name' => 'Application Role Confirmation',
                'template_key' => 'application_confirmation_request',
                'template_type' => 'sms',
                'subject' => null,
                'body_template' => "Dear {{applicant_name}}, please review the role details for {{form_title}} ({{department_name}}) and confirm if you wish to proceed: {{confirmation_url}}",
                'is_enabled' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $cols = [];
            foreach (['confirmation_status', 'confirmation_sent_at', 'confirmation_responded_at', 'confirmation_note'] as $col) {
                if (Schema::hasColumn('applications', $col)) {
                    $cols[] = $col;
                }
            }
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        DB::table('notification_templates')
            ->where('template_key', 'application_confirmation_request')
            ->delete();
    }
};
