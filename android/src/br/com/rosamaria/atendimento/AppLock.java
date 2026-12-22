package br.com.rosamaria.atendimento;

// Trava do app (ADR-0009, CA-13.7): depois de mais de 5 minutos fora, ou ao abrir o app,
// pede a digital (ou o PIN/padrão do celular) antes de mostrar a tela em que a Rosa estava.

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;

final class AppLock implements BiometricUnlock.Callback {
    static final int REQUEST_CREDENTIAL = 4107;

    // Decisão aceita em 20/12/2026 (ADR-0009): fora do app por mais de 5 minutos trava.
    private static final long LOCK_AFTER_MS = 5L * 60L * 1000L;
    private static final String FAILED_MESSAGE =
        "Não foi possível confirmar. Tente de novo ou use o bloqueio do celular.";

    private final Activity activity;
    private final View content;
    private final LockOverlay overlay;
    // Null abaixo do Android 9: aí a trava usa só o PIN/padrão do celular.
    private final BiometricUnlock biometric;

    private boolean hasLeft = false;
    private long leftAtMs = 0L;
    private boolean locked = false;
    private boolean autoPromptDue = false;
    private boolean authInProgress = false;

    AppLock(Activity activity, View content, LockOverlay overlay) {
        this.activity = activity;
        this.content = content;
        this.overlay = overlay;
        this.biometric = Build.VERSION.SDK_INT >= 28 ? new BiometricUnlock(activity, this) : null;
    }

    static boolean isDeviceSecure(Context context) {
        KeyguardManager keyguard = (KeyguardManager) context.getSystemService(Context.KEYGUARD_SERVICE);
        return keyguard != null && keyguard.isDeviceSecure();
    }

    boolean isLocked() {
        return locked;
    }

    void onStart() {
        overlay.setNoticeVisible(!isDeviceSecure(activity));
        // Celular sem bloqueio de tela não é trancado: o aviso fixo já informa isso.
        if (!locked && shouldLock() && isDeviceSecure(activity)) {
            lock();
        }
    }

    void onResume() {
        // Pede a digital sozinho só logo depois de travar; a volta de uma tela de PIN não repete.
        if (autoPromptDue) {
            autoPromptDue = false;
            startUnlock();
        }
    }

    void onStop() {
        hasLeft = true;
        leftAtMs = SystemClock.elapsedRealtime();
        if (biometric != null) {
            biometric.cancel();
        }
    }

    // Botão "Desbloquear": digital (API 28+) ou PIN/padrão (API 24 a 27).
    void startUnlock() {
        if (!locked || authInProgress) {
            return;
        }
        if (biometric != null) {
            authInProgress = true;
            biometric.start();
        } else {
            startDeviceCredential();
        }
    }

    // Botão "Usar o bloqueio do celular": abre a tela de PIN/padrão do sistema.
    void startDeviceCredential() {
        if (!locked || authInProgress) {
            return;
        }
        KeyguardManager keyguard = (KeyguardManager) activity.getSystemService(Context.KEYGUARD_SERVICE);
        Intent intent = keyguard == null ? null : keyguard.createConfirmDeviceCredentialIntent(
            "Rosa Maria", "Confirme o bloqueio do celular para abrir o app.");
        if (intent == null) {
            // O Android devolve null só quando não há bloqueio nenhum: não há o que confirmar.
            unlock();
            return;
        }
        authInProgress = true;
        activity.startActivityForResult(intent, REQUEST_CREDENTIAL);
    }

    void onActivityResult(int requestCode, int resultCode) {
        if (requestCode != REQUEST_CREDENTIAL) {
            return;
        }
        authInProgress = false;
        if (resultCode == Activity.RESULT_OK) {
            unlock();
        } else {
            overlay.setMessage(FAILED_MESSAGE);
        }
    }

    // Respostas do BiometricUnlock.
    @Override
    public void onUnlocked() {
        unlock();
    }

    @Override
    public void onCancelled() {
        authInProgress = false;
    }

    @Override
    public void onFailed() {
        authInProgress = false;
        overlay.setMessage(FAILED_MESSAGE);
    }

    @Override
    public void onUseDeviceCredential() {
        authInProgress = false;
        startDeviceCredential();
    }

    private boolean shouldLock() {
        // Primeira abertura (processo novo) sempre trava; depois, só se ficou fora mais de 5 min.
        return !hasLeft || SystemClock.elapsedRealtime() - leftAtMs > LOCK_AFTER_MS;
    }

    private void lock() {
        locked = true;
        autoPromptDue = true;
        authInProgress = false;
        overlay.setMessage("");
        content.setVisibility(View.INVISIBLE);
        overlay.show();
    }

    private void unlock() {
        locked = false;
        authInProgress = false;
        autoPromptDue = false;
        overlay.hide();
        content.setVisibility(View.VISIBLE);
    }
}
