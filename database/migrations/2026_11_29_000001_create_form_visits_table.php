<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('form_visits')) {
            Schema::create('form_visits', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('form_id')->index();
                $table->string('visitor_hash', 64)->index();
                $table->string('ip_address', 45)->nullable();
                $table->string('device_type', 32)->default('Desktop');
                $table->string('os', 64)->default('Unknown');
                $table->string('browser', 64)->default('Unknown');
                $table->string('country', 100)->nullable();
                $table->string('region', 100)->nullable();
                $table->string('city', 100)->nullable();
                $table->string('area', 160)->nullable();
                $table->string('referrer', 255)->nullable();
                $table->timestamp('visited_at')->useCurrent()->index();
                $table->timestamps();

                $table->foreign('form_id')
                    ->references('id')
                    ->on('application_forms')
                    ->onDelete('cascade');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('form_visits');
    }
};
