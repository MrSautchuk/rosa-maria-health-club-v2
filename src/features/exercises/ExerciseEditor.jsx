import { useEffect, useId, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Field, PageHeader, Loading, ErrorState } from '../../components/ui.jsx';
import { PhotoPicker } from '../../components/PhotoPicker.jsx';
import { validateExercise } from '../../../shared/domain/validation.js';

export function ExerciseEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const list = useApi('/exercises');
  const current = list.data?.items.find((e) => String(e.id) === id);
  const [values, setValues] = useState(null);
  const [photo, setPhoto] = useState({ file: null, remove: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const listId = useId();

  useEffect(() => { setValues(null); setPhoto({ file: null, remove: false }); setErrors({}); }, [id]);
  useEffect(() => {
    if (values) return;
    if (isNew) setValues({ name: '', category: '', description: '' });
    else if (current) setValues({ name: current.name, category: current.category, description: current.description });
  }, [isNew, current, values]);

  if (list.error) return <ErrorState error={list.error} onRetry={list.reload} />;
  if (!values) return list.loading ? <Loading /> : <ErrorState error={{ message: 'Exercício não encontrado.' }} />;

  const set = (k, v) => { setValues((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    const errs = validateExercise(values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    let saved;
    try {
      saved = isNew ? await api.post('/exercises', values) : await api.put(`/exercises/${id}`, values);
    } catch (err) {
      setErrors(err.fieldErrors);
      toast.error(err.message);
      setBusy(false);
      return;
    }
    try {
      if (photo.file) await api.upload(`/exercises/${saved.id}/photo`, photo.file);
      else if (photo.remove && current?.photo) await api.del(`/exercises/${saved.id}/photo`);
      toast.success(isNew ? 'Exercício cadastrado.' : 'Exercício atualizado.');
      navigate('/exercicios');
    } catch (err) {
      // Dados salvos, mas a foto falhou: fica na tela para tentar de novo.
      toast.error(`Dados salvos, mas a foto não foi gravada: ${err.message}`);
      if (isNew) navigate(`/exercicios/${saved.id}`, { replace: true });
      list.reload({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive() {
    try {
      await api.put(`/exercises/${id}`, { active: !current.active });
      toast.success(current.active ? 'Exercício arquivado. Ele some da lista de escolha dos treinos.' : 'Exercício reativado.');
      list.reload({ silent: true });
    } catch (err) { toast.error(err.message); }
  }

  return (
    <>
      <PageHeader title={isNew ? 'Novo exercício' : values.name || 'Exercício'} eyebrow="Biblioteca de aparelhos" back={{ to: '/exercicios', label: 'Exercícios' }} />
      <form className="card card-pad stack" style={{ maxWidth: 760 }} onSubmit={submit} noValidate>
        <Field label="Nome do exercício" error={errors.name}>
          {(a) => <input className="input" {...a} value={values.name} onChange={(e) => set('name', e.target.value)} />}
        </Field>
        <Field label="Grupo muscular / categoria" optional hint="Escolha um existente ou digite um novo.">
          {(a) => (
            <>
              <input className="input" {...a} list={listId} value={values.category} onChange={(e) => set('category', e.target.value)} />
              <datalist id={listId}>{(list.data?.categories ?? []).map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}
        </Field>
        <Field label="Descrição / observações" optional>
          {(a) => <textarea className="textarea" {...a} value={values.description} onChange={(e) => set('description', e.target.value)} />}
        </Field>
        <PhotoPicker current={current?.photo} value={photo} onChange={setPhoto} />
        <div className="form-actions" style={{ justifyContent: 'space-between' }}>
          <div>
            {!isNew && current && (
              <button type="button" className="btn btn-ghost" onClick={toggleArchive}>{current.active ? 'Arquivar exercício' : 'Reativar exercício'}</button>
            )}
          </div>
          <div className="row">
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/exercicios')}>Cancelar</button>
            <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />}Salvar exercício</button>
          </div>
        </div>
      </form>
    </>
  );
}
