import { Dumbbell } from 'lucide-react';
import { Monogram } from '../../components/ui.jsx';

// Política de privacidade pública (M11, LGPD). Rota do front, sem login: /privacidade.
// RASCUNHO: o texto precisa da aprovação do Allan e de revisão jurídica antes de publicar.
const CONTATO_PENDENTE = 'Contato do estúdio: A PREENCHER pelo Allan';

export function PoliticaPrivacidadePage() {
  return (
    <div className="public-anamnesis-screen">
      <div className="public-anamnesis-wrap">
        <header className="public-brand">
          <Monogram size={44} />
          <div>
            <div className="auth-brand-name">Rosa Maria</div>
            <div className="auth-brand-sub" style={{ justifyContent: 'center' }}>
              <Dumbbell aria-hidden="true" />HEALTH CLUB
            </div>
          </div>
        </header>

        <main className="card card-pad stack-lg">
          <div className="stack-sm">
            <p className="small" role="note" style={{ fontWeight: 600 }}>
              Rascunho: texto sujeito à aprovação do Allan e revisão jurídica.
            </p>
            <h1 style={{ fontSize: 'var(--fs-xl)' }}>Política de privacidade</h1>
            <p className="small muted">Rosa Maria Health Club. Como usamos os seus dados pessoais e os seus dados de saúde.</p>
          </div>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Quem cuida dos seus dados</h2>
            <p className="small">O estúdio Rosa Maria Health Club é o responsável pelos seus dados.</p>
            <p className="small">{CONTATO_PENDENTE}.</p>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>O que coletamos</h2>
            <ul className="small stack-sm">
              <li>Dados de identificação e de contato, como nome e telefone.</li>
              <li>Ficha de anamnese, com perguntas sobre sua saúde, lesões, medicamentos e restrições.</li>
              <li>Avaliações e medidas do corpo, inclusive resultados de exames de bioimpedância, quando forem enviados.</li>
              <li>Treinos, presença nas aulas e evolução.</li>
              <li>Fotos enviadas para o seu cadastro, quando houver.</li>
            </ul>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Para que usamos</h2>
            <p className="small">
              Para montar treinos seguros para você, acompanhar a sua saúde e organizar os seus atendimentos.
              Não usamos os seus dados para outra finalidade sem avisar você antes.
            </p>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Base legal</h2>
            <p className="small">
              Usamos os dados de saúde com o seu consentimento, que você dá ao marcar a caixa na ficha de anamnese,
              e para a tutela da saúde (LGPD, art. 11). Você pode retirar o consentimento a qualquer momento.
            </p>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Com quem compartilhamos</h2>
            <p className="small">
              Não vendemos nem repassamos os seus dados a outras pessoas ou empresas. Os dados ficam no servidor do estúdio.
              O estúdio também mantém cópias de segurança em um provedor de armazenamento em nuvem contratado, com o arquivo
              cifrado antes do envio. Esse provedor guarda o arquivo, mas não tem como lê-lo.
              [A confirmar antes da publicação: o primeiro backup agendado na nuvem ainda precisa ser conferido.]
            </p>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Por quanto tempo guardamos</h2>
            <p className="small">
              Guardamos os seus dados enquanto você for atendido pelo estúdio. Se você pedir a exclusão, apagamos os seus dados.
              Os dados apagados podem continuar nas cópias de segurança até essas cópias serem substituídas pelas mais novas.
            </p>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Seus direitos</h2>
            <p className="small">Você pode pedir ao estúdio, pelo contato acima:</p>
            <ul className="small stack-sm">
              <li>confirmação de que tratamos seus dados e acesso a eles;</li>
              <li>correção de dados incompletos ou errados;</li>
              <li>exclusão dos seus dados;</li>
              <li>informação sobre com quem os dados foram compartilhados (no caso, ninguém);</li>
              <li>retirada do consentimento, a qualquer momento. Isso não desfaz o que já foi feito com base nele.</li>
            </ul>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Segurança</h2>
            <p className="small">
              O acesso ao sistema é feito com senha e só por pessoas autorizadas pelo estúdio. Aparelhos que deixam de ser usados
              podem ser desconectados. Se houver um incidente que possa causar risco a você, avisaremos você e a Autoridade Nacional
              de Proteção de Dados (ANPD) dentro do prazo da lei.
            </p>
          </section>

          <section className="stack-sm">
            <h2 style={{ fontSize: 'var(--fs-md)' }}>Mudanças nesta política</h2>
            <p className="small">
              Se esta política mudar de forma importante, avisaremos você antes de a mudança valer.
            </p>
          </section>

          <p className="xs muted">Rascunho de 24/12/2026. Última atualização: A PREENCHER pelo Allan.</p>
        </main>
      </div>
    </div>
  );
}
