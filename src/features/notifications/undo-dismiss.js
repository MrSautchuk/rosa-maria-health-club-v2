// Ação "Desfazer" do toast que confirma a dispensa de um aviso (T-11.10, janela de 5 s).
// Recebe o post e o toast por parâmetro: a tela que dispensa monta o toast com esta ação.
import { NOTIFICATION_TEXT } from './notification-texts.js';

/** Ação do toast (formato de Toast.jsx: { label, onClick }). Desfaz no servidor e avisa a tela. */
export function undoDismissAction({ post, toast, onUndone }, notice) {
  return {
    label: NOTIFICATION_TEXT.undoLabel,
    onClick: async () => {
      try {
        await post(`/notifications/${notice.id}/undo`);
        toast.success(NOTIFICATION_TEXT.restored);
        onUndone?.();
      } catch (err) {
        toast.error(err.message);
      }
    },
  };
}
