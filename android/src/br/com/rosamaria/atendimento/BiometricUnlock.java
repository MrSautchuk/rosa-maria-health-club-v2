package br.com.rosamaria.atendimento;

// Digital do aparelho pelo BiometricPrompt (Android 9 ou mais, ADR-0009).
// Só deve ser criada em API 28+: o AppLock garante isso antes de chamar.

import android.app.Activity;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;

final class BiometricUnlock {
    // Quem usa esta classe decide o que fazer em cada resultado.
    interface Callback {
        void onUnlocked();
        void onCancelled();
        void onFailed();
        void onUseDeviceCredential();
    }

    private static final String NEGATIVE_LABEL = "Usar o bloqueio do celular";
    // Código do botão negativo (13). Não está no android.jar público, então é fixo aqui.
    private static final int ERROR_NEGATIVE_BUTTON = 13;

    private final Activity activity;
    private final Callback callback;
    private CancellationSignal signal;

    BiometricUnlock(Activity activity, Callback callback) {
        this.activity = activity;
        this.callback = callback;
    }

    void start() {
        signal = new CancellationSignal();
        buildPrompt().authenticate(signal, activity.getMainExecutor(), new ResultListener(callback));
    }

    // Chamado quando o app sai da tela: o prompt do sistema fecha sem deixar nada pendurado.
    void cancel() {
        if (signal != null) {
            signal.cancel();
            signal = null;
        }
    }

    private BiometricPrompt buildPrompt() {
        BiometricPrompt.Builder builder = new BiometricPrompt.Builder(activity)
            .setTitle("Rosa Maria")
            .setSubtitle("Confirme para abrir o app");
        if (Build.VERSION.SDK_INT >= 30) {
            // API 30+: o próprio prompt aceita o PIN/padrão. Não pode haver botão negativo junto.
            builder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG
                | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
        } else {
            // API 28 e 29: o botão negativo é obrigatório e leva ao PIN/padrão do celular.
            builder.setNegativeButton(NEGATIVE_LABEL, activity.getMainExecutor(),
                (dialog, which) -> callback.onUseDeviceCredential());
        }
        return builder.build();
    }

    // Estático e recebendo o Callback: a classe interna ResultListener não depende de membros privados da externa.
    static void handleError(Callback callback, int errorCode) {
        switch (errorCode) {
            case ERROR_NEGATIVE_BUTTON:
                // O botão já chamou onUseDeviceCredential; não faz nada aqui para não abrir duas vezes.
                return;
            case BiometricPrompt.BIOMETRIC_ERROR_CANCELED:
            case BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED:
                callback.onCancelled();
                return;
            case BiometricPrompt.BIOMETRIC_ERROR_NO_BIOMETRICS:
            case BiometricPrompt.BIOMETRIC_ERROR_HW_NOT_PRESENT:
            case BiometricPrompt.BIOMETRIC_ERROR_HW_UNAVAILABLE:
                // Sem digital utilizável: vai direto para o PIN/padrão, sem loop de tentativas.
                callback.onUseDeviceCredential();
                return;
            default:
                // Ex.: bloqueio por excesso de erros. A tela de bloqueio mostra o botão de PIN.
                callback.onFailed();
        }
    }

    // Estática (sem acesso à instância externa): o D8 do build-tools 33 falha com NPE nos accessors sintéticos.
    static final class ResultListener extends BiometricPrompt.AuthenticationCallback {
        private final Callback callback;

        ResultListener(Callback callback) {
            this.callback = callback;
        }

        @Override
        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
            callback.onUnlocked();
        }

        @Override
        public void onAuthenticationError(int errorCode, CharSequence errString) {
            handleError(callback, errorCode);
        }
    }
}
