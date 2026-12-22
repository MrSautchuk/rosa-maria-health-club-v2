// Excluir aluno (T-19.18, a aprovar pelo Allan): pede a digitação do nome do aluno antes de liberar o botão.
// Só o superuser chega aqui. Falha mostra o motivo do servidor; sucesso fecha e avisa na tela.
import { useState } from 'react';
import { TypeToConfirmDialog } from '../../components/TypeToConfirmDialog.jsx';
import { ErrorNotice } from './AdminStatus.jsx';
import { deleteAdminStudent } from './admin-api.js';
import { serverFailure } from './admin-rules.js';

export function StudentDeleteDialog({ student, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      // O nome vai como está no cadastro: o botão só libera depois de bater com o que foi digitado.
      const result = await deleteAdminStudent(student.id, student.name);
      onDone(result);
    } catch (error) {
      setFailure(serverFailure(error, 'Não deu para excluir agora. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <TypeToConfirmDialog
      title={`Excluir ${student.name}?`}
      consequence="Esta ação não tem como desfazer. Somem a ficha, a anamnese, a agenda, os atendimentos, os treinos feitos, as avaliações físicas, as fotos e os avisos do aluno. As cópias de segurança já feitas não mudam. Se for só para tirar o aluno da agenda, a personal pode inativar o cadastro em vez de excluir."
      expected={student.name}
      fieldLabel="Para confirmar, digite o nome do aluno"
      confirmLabel="Excluir aluno"
      busy={busy}
      error={failure && <ErrorNotice failure={failure} />}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
