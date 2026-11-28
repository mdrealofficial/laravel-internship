<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class FormVisit extends Model
{
    use HasUuids;

    protected $fillable = [
        'id',
        'form_id',
        'visitor_hash',
        'ip_address',
        'device_type',
        'os',
        'browser',
        'country',
        'region',
        'city',
        'area',
        'referrer',
        'visited_at',
    ];

    protected $casts = [
        'visited_at' => 'datetime',
    ];

    public function form()
    {
        return $this->belongsTo(ApplicationForm::class, 'form_id', 'id');
    }
}
