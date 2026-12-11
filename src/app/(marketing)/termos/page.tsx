import type { Metadata } from "next";
import { site } from "@/lib/site";
import { LegalPage } from "../legal";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermsPage() {
  return (
    <LegalPage title="Termos de uso">
      <p>Última atualização: {site.updatedAt}. Ao criar uma conta no {site.operator}, você concorda com estes termos.</p>
      <h2>O serviço</h2>
      <p>O {site.operator} é uma ferramenta para criar, enviar e acompanhar orçamentos comerciais. Os orçamentos são de responsabilidade da empresa que os emite.</p>
      <h2>Inteligência artificial</h2>
      <p>
        Os rascunhos gerados por IA são sugestões. Valores, quantidades e condições devem ser conferidos por você antes de salvar e enviar.
        Os cálculos de totais, descontos e acréscimos são feitos pelo sistema a partir dos valores informados.
      </p>
      <h2>Aprovação pelo cliente</h2>
      <p>
        A aprovação registrada pelo link público indica a concordância do cliente com o orçamento naquela versão, com data e hora.
        Ela não representa pagamento nem substitui contrato quando este for exigido.
      </p>
      <h2>Sua conta</h2>
      <ul>
        <li>Mantenha sua senha em segurança e não compartilhe o acesso.</li>
        <li>Você é responsável pelos dados de clientes que cadastra e por ter base legal para tratá-los.</li>
        <li>É proibido usar o serviço para envio de mensagens não solicitadas ou conteúdo ilícito.</li>
      </ul>
      <h2>Planos</h2>
      <p>Os limites de cada plano são exibidos em Configurações → Plano e uso.</p>
      <p>
        Os planos pagos são cobrados mensalmente pelo Asaas, por Pix, boleto ou cartão, com renovação automática. O plano é ativado quando o pagamento é
        confirmado. Você pode trocar de plano ou cancelar a qualquer momento em Configurações → Plano e uso. Ao mudar para um plano mais caro, você paga a
        diferença proporcional aos dias que faltam no período já pago, e o novo plano é liberado quando esse pagamento é confirmado. Após o
        cancelamento não há novas cobranças e os recursos pagos continuam até o fim do período já pago.
      </p>
      <p>
        Se uma mensalidade não for paga até o vencimento, os recursos do plano continuam por 7 dias; depois disso a empresa passa para o plano Gratuito.
        Nenhum dado é apagado por causa de atraso ou cancelamento.
      </p>
      <h2>Equipe</h2>
      <p>
        O dono da conta e os administradores podem convidar pessoas para a empresa, dentro do limite de usuários do plano. Quem convida é responsável por
        dar acesso apenas a quem deve ver os dados da empresa e pode remover esse acesso a qualquer momento.
      </p>
      <h2>Encerramento</h2>
      <p>Você pode exportar seus dados e excluir sua conta a qualquer momento. Podemos suspender contas que violem estes termos.</p>
    </LegalPage>
  );
}
