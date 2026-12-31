# Implementações futuras

Lista do que ficou para depois, com a decisão do Allan (22/12/2026). Não é backlog de sprint: cada item
vira card quando chegar a hora. Itens já em andamento ou concluídos não entram aqui.

| # | Item | Quando | Por que ficou para depois |
| --- | --- | --- | --- |
| 1 | **Autenticação de dois fatores (2FA) do superuser** (autenticador) | Depois | Por ora sem 2FA: deixaria os testes mais burocráticos. |
| 2 | **Painel PWA de monitoramento** com status do sistema e alertas e notificações no celular | Depois | Mesmo modelo do robô sentinela. Avisa quando precisa de atenção. |
| 3 | **Portal da nutricionista** | Depois | Spec atual: `docs/spec/portal-nutricionista.md` (decisões de 16/12 e 31/12/2026). O papel `nutritionist` já tem a tela de Configurações (`/nutritionist/settings`); o portal em si ainda não existe. |
| 4 | **Integrações e alerta por e-mail** (alerta de erro grave e de backup que não rodou) | Depois | Conectar as contas reais todas juntas no fim. |
| 5 | **Pentest** do sistema | Depois de subir na Oracle | Um ambiente hospedado dá um cenário mais real. Só com autorização escrita. |
| 6 | **Restaurar senha por e-mail** | Se a Rosa pedir | Hoje a senha é trocada pelo superuser (reset). Não existe código de recuperação (ADR-0012). |
| 7 | **Domínio próprio** no lugar do sslip.io | Se a Rosa pedir | O endereço atual já funciona com HTTPS. |

## Avisos do monitoramento com o app fechado (ponto de extensão)

O monitoramento (`/admin/monitoramento`) avisa no celular só com a página aberta, pela Notification API. O ponto de extensão para o aviso com o app fechado é a função `showAlert` em `src/features/admin/MonitorPage.jsx`: ela já usa o registro do service worker quando existe. Próximo passo: Web Push no servidor, disparado quando `worsenedItems` (`shared/domain/monitor-status.js`) acusa piora, com o mesmo texto de `alertText`. Fica para depois: exige chave VAPID e assinatura do aparelho do superuser.
