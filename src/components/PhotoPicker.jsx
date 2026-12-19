import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Replace } from 'lucide-react';
import { Thumb } from './ui.jsx';
import { photoUrl } from '../lib/api.js';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT = 15 * 1024 * 1024;

/** Reduz a foto no próprio navegador (até 1280 px) antes de enviar. */
export async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', 0.85));
  return blob?.type === 'image/webp' ? blob : new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85));
}

/**
 * Seleção da foto do aparelho com pré-visualização.
 * value: { file: Blob|null, remove: boolean }  current: nome do arquivo salvo
 */
export function PhotoPicker({ current, value, onChange, error }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    if (!value?.file) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value?.file]);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    if (!ACCEPT.includes(file.type)) { setLocalError('Use uma imagem JPG, PNG ou WebP.'); return; }
    if (file.size > MAX_INPUT) { setLocalError('Imagem muito grande (máximo 15 MB).'); return; }
    try {
      onChange({ file: await shrinkImage(file), remove: false });
    } catch {
      setLocalError('Não foi possível ler esta imagem. Tente outra.');
    }
  }

  const showing = preview ?? (value?.remove ? null : photoUrl(current));
  const hasPhoto = !!showing;
  return (
    <div className="field">
      <span className="field-label">Foto do aparelho <span className="opt">(opcional)</span></span>
      <div className="photo-picker">
        {hasPhoto
          ? <span className="thumb thumb-lg"><img src={showing} alt="Pré-visualização da foto do aparelho" /></span>
          : <Thumb large />}
        <div className="stack-sm">
          <input ref={input} type="file" accept={ACCEPT.join(',')} onChange={pick} className="sr-only" tabIndex={-1} aria-hidden="true" />
          <button type="button" className="btn btn-secondary" onClick={() => input.current.click()}>
            {hasPhoto ? <><Replace aria-hidden="true" />Substituir foto</> : <><ImagePlus aria-hidden="true" />Escolher foto</>}
          </button>
          {hasPhoto && (
            <button type="button" className="btn btn-ghost" onClick={() => onChange({ file: null, remove: true })}>
              <Trash2 aria-hidden="true" />Remover foto
            </button>
          )}
          {preview && <span className="field-hint">Pré-visualização. A foto é gravada ao salvar.</span>}
          {value?.remove && current && <span className="field-hint">A foto será removida ao salvar.</span>}
          <span className="field-hint">Foto do equipamento, para identificá-lo. JPG, PNG ou WebP.</span>
          {(localError || error) && <span className="field-error" role="alert">{localError || error}</span>}
        </div>
      </div>
    </div>
  );
}
