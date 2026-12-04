<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\SupabaseCompatController;
use App\Http\Controllers\AuthCompatController;
use App\Http\Controllers\StorageCompatController;
use App\Http\Controllers\EdgeFunctionCompatController;
use App\Http\Controllers\SystemUpdateController;
use App\Http\Controllers\FormAnalyticsController;
use App\Http\Controllers\ApplicationUpdateController;
use App\Http\Controllers\ApplicationConfirmationController;

// Supabase Compatibility API
Route::prefix('api/supabase-compat')->group(function () {
    Route::post('query', [SupabaseCompatController::class, 'query']);
    
    Route::post('auth/signin', [AuthCompatController::class, 'signin']);
    Route::post('auth/signup', [AuthCompatController::class, 'signup']);
    Route::post('auth/signout', [AuthCompatController::class, 'signout']);
    Route::get('auth/session', [AuthCompatController::class, 'session']);
    Route::post('auth/update-user', [AuthCompatController::class, 'updateUser']);
    
    Route::post('storage/upload', [StorageCompatController::class, 'upload']);
    Route::post('functions/{name}', [EdgeFunctionCompatController::class, 'invoke']);
    Route::post('system/update', [SystemUpdateController::class, 'update']);
    Route::post('system/maintenance', [SystemUpdateController::class, 'maintenance']);
});

// Form Visitor Analytics Routes
Route::post('api/analytics/form-visit', [FormAnalyticsController::class, 'track']);
Route::get('api/analytics/form-stats', [FormAnalyticsController::class, 'stats']);

// Application Update (Missing Fields Recovery) Routes
Route::post('api/application-update/send-links', [ApplicationUpdateController::class, 'sendLinks']);
Route::get('api/application-update/load', [ApplicationUpdateController::class, 'load']);
Route::post('api/application-update/submit', [ApplicationUpdateController::class, 'submit']);

Route::post('api/application-confirmation/send-links', [ApplicationConfirmationController::class, 'sendLinks']);
Route::get('api/application-confirmation/load', [ApplicationConfirmationController::class, 'load']);
Route::post('api/application-confirmation/submit', [ApplicationConfirmationController::class, 'submit']);

// Storage Fallback Route (handles requests if symbolic link is broken or missing)
Route::get('storage/{bucket}/{path}', [StorageCompatController::class, 'serve'])->where('path', '.*');
Route::get('storage-asset/{bucket}/{path}', [StorageCompatController::class, 'serve'])->where('path', '.*');

// Email Tracking & WebView Routes
Route::get('api/mail-track/open/{id}', [EdgeFunctionCompatController::class, 'trackOpen']);
Route::get('api/mail-track/click/{id}', [EdgeFunctionCompatController::class, 'trackClick']);
Route::get('api/mail-track/webview/{id}', [EdgeFunctionCompatController::class, 'webview']);

// Dynamic favicon.ico (serves uploaded favicon from site_settings instead of static Lovable icon)
Route::get('/favicon.ico', function () {
    $faviconUrl = \Illuminate\Support\Facades\DB::table('site_settings')
        ->where('setting_key', 'favicon_url')
        ->value('setting_value');

    if ($faviconUrl && preg_match('#/storage-asset/([^/]+)/(.+)$#', $faviconUrl, $matches)) {
        $fullPath = "{$matches[1]}/{$matches[2]}";
        if (\Illuminate\Support\Facades\Storage::disk('public')->exists($fullPath)) {
            $filePath = \Illuminate\Support\Facades\Storage::disk('public')->path($fullPath);
            $mimeType = \Illuminate\Support\Facades\Storage::disk('public')->mimeType($fullPath) ?: 'image/png';
            return response()->file($filePath, [
                'Content-Type' => $mimeType,
                'Cache-Control' => 'public, max-age=3600',
            ]);
        }
    }

    if ($faviconUrl && filter_var($faviconUrl, FILTER_VALIDATE_URL)) {
        return redirect($faviconUrl);
    }

    return response()->file(public_path('favicon.svg'), [
        'Content-Type' => 'image/svg+xml',
        'Cache-Control' => 'public, max-age=3600',
    ]);
});

// Wildcard SPA route
Route::get('/{any?}', function () {
    return view('app');
})->where('any', '^(?!api|storage|up).*');

