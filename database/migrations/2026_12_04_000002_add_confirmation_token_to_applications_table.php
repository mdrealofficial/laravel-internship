<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            if (!Schema::hasColumn('applications', 'confirmation_token')) {
                $table->string('confirmation_token', 32)->nullable()->unique()->after('confirmation_status');
            }
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            if (Schema::hasColumn('applications', 'confirmation_token')) {
                $table->dropUnique(['confirmation_token']);
                $table->dropColumn('confirmation_token');
            }
        });
    }
};
