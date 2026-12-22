package br.com.rosamaria.atendimento;

// Tela de bloqueio (cobre o app inteiro) e aviso fixo do celular sem bloqueio de tela (ADR-0009, CA-13.7).

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

final class LockOverlay {
    static final String NO_SCREEN_LOCK_NOTICE =
        "Este celular não tem bloqueio de tela. Configure um para proteger os dados da Rosa.";

    private static final int COLOR_OBSIDIAN = Color.parseColor("#09090B");
    private static final int COLOR_SURFACE = Color.parseColor("#141417");
    private static final int COLOR_LINE = Color.parseColor("#32302B");
    private static final int COLOR_TEXT = Color.parseColor("#F4F1EA");
    private static final int COLOR_MUTED = Color.parseColor("#A19B90");
    private static final int COLOR_GOLD = Color.parseColor("#D4AF62");
    private static final int COLOR_ON_GOLD = Color.parseColor("#11100C");

    private final Activity activity;
    private final LinearLayout lockView;
    private final TextView noticeView;
    private TextView messageView;

    // onRetry: pede a digital de novo. onCredential: abre o PIN/padrão do celular.
    LockOverlay(Activity activity, Runnable onRetry, Runnable onCredential) {
        this.activity = activity;
        this.lockView = buildLockView(onRetry, onCredential);
        this.noticeView = buildNoticeView();
    }

    View lockView() {
        return lockView;
    }

    View noticeView() {
        return noticeView;
    }

    void show() {
        lockView.setVisibility(View.VISIBLE);
    }

    void hide() {
        lockView.setVisibility(View.GONE);
    }

    void setMessage(String message) {
        messageView.setText(message == null ? "" : message);
    }

    // Aviso fixo: só aparece em celular sem PIN, padrão nem digital.
    void setNoticeVisible(boolean visible) {
        noticeView.setVisibility(visible ? View.VISIBLE : View.GONE);
    }

    private LinearLayout buildLockView(Runnable onRetry, Runnable onCredential) {
        LinearLayout container = new LinearLayout(activity);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setGravity(Gravity.CENTER);
        container.setBackgroundColor(COLOR_OBSIDIAN);
        // Consome os toques: a tela de baixo não recebe nada enquanto estiver trancada.
        container.setClickable(true);
        int pad = dp(24);
        container.setPadding(pad, pad, pad, pad);
        container.setVisibility(View.GONE);

        container.addView(buildText("Rosa Maria Health Club", COLOR_TEXT, 17, true), block(0));
        container.addView(buildText("Confirme para abrir o atendimento.", COLOR_MUTED, 13, false), block(6));
        messageView = buildText("", COLOR_MUTED, 13, false);
        container.addView(messageView, block(10));

        Button retryButton = makeButton("Desbloquear", true);
        retryButton.setOnClickListener(v -> onRetry.run());
        container.addView(retryButton, block(18));

        Button credentialButton = makeButton("Usar o bloqueio do celular", false);
        credentialButton.setOnClickListener(v -> onCredential.run());
        container.addView(credentialButton, block(10));
        return container;
    }

    private TextView buildNoticeView() {
        TextView notice = buildText(NO_SCREEN_LOCK_NOTICE, COLOR_TEXT, 13, false);
        notice.setBackgroundColor(COLOR_SURFACE);
        notice.setGravity(Gravity.CENTER_VERTICAL);
        int pad = dp(10);
        notice.setPadding(pad, pad, pad, pad);
        notice.setVisibility(View.GONE);
        return notice;
    }

    private TextView buildText(String text, int color, int sizeSp, boolean bold) {
        TextView view = new TextView(activity);
        view.setText(text);
        view.setTextColor(color);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp);
        if (bold) {
            view.setTypeface(Typeface.DEFAULT_BOLD);
        }
        return view;
    }

    private Button makeButton(String text, boolean primary) {
        Button button = new Button(activity);
        button.setText(text);
        button.setAllCaps(false);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        button.setTypeface(Typeface.DEFAULT_BOLD);
        button.setMinimumHeight(dp(44));

        GradientDrawable background = new GradientDrawable();
        background.setCornerRadius(dp(8));
        if (primary) {
            background.setColor(COLOR_GOLD);
            button.setTextColor(COLOR_ON_GOLD);
        } else {
            background.setColor(COLOR_OBSIDIAN);
            background.setStroke(dp(1), COLOR_LINE);
            button.setTextColor(COLOR_TEXT);
        }
        button.setBackground(background);
        return button;
    }

    // Largura total e margem no topo, em dp.
    private LinearLayout.LayoutParams block(int topDp) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        params.topMargin = dp(topDp);
        return params;
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            activity.getResources().getDisplayMetrics()
        ));
    }
}
