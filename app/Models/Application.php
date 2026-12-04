<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class Application extends Model
{
    use HasUuids;

    protected $fillable = ['id', 'form_id', 'form_type', 'department_id', 'applicant_name', 'applicant_email', 'applicant_phone', 'status', 'is_archived', 'admin_notes', 'reviewed_by', 'reviewed_at', 'delivery_status', 'confirmation_status', 'confirmation_token', 'confirmation_sent_at', 'confirmation_responded_at', 'confirmation_note', 'skill_score', 'interview_scheduled_at', 'interview_meeting_link', 'interview_type', 'ai_screening'];

    protected $casts = [
        'is_archived' => 'boolean',
        'reviewed_at' => 'datetime',
        'interview_scheduled_at' => 'datetime',
        'confirmation_sent_at' => 'datetime',
        'confirmation_responded_at' => 'datetime',
    ];

    public function form()
    {
        return $this->belongsTo(ApplicationForm::class, 'form_id', 'id');
    }

    public function department()
    {
        return $this->belongsTo(Department::class, 'department_id', 'id');
    }

    public function responses()
    {
        return $this->hasMany(ApplicationResponse::class, 'application_id', 'id');
    }
}
