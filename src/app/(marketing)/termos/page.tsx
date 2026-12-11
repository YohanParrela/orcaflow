import type { Metadata } from "next";
import { site } from "@/lib/site";
import { LegalPage } from "../legal";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermsPage() {
  const contact = site.supportEmail ? <a className="underline" href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a> : "os canais de contato informados no site";
  const byOperator = site.operator !== "OrçaFlow" ? ` (${site.operator})` : "";
  const identity = [site.operator, site.document && `CNPJ ${site.document}`, site.address].filter(Boolean).join(", ");
  return (
    <LegalPage title="Termos de uso">
      <p>Última atualização: {site.updatedAt}. Ao criar uma conta no OrçaFlow, você concorda com estes termos.</p>
      <p>O serviço é oferecido por {identity}. Contato: {contact}.</p>
      <h2>O serviço</h2>
      <p>O OrçaFlow é uma ferramenta para criar, enviar e acompanhar orçamentos comerciais. Os orçamentos são de responsabilidade da empresa que os emite.</p>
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
      <h2>Direito de arrependimento</h2>
      <p>
        Na primeira contratação de um plano pago, você pode desistir em até 7 dias a partir do pagamento e receber de volta o valor integral dessa
        primeira mensalidade (Código de Defesa do Consumidor, art. 49). Para isso, cancele a assinatura em Configurações → Plano e uso e peça o
        reembolso por {contact}. A devolução é feita pelo mesmo meio de pagamento. Fora desse caso, mensalidades já pagas não são devolvidas, nem
        de forma proporcional, e o plano continua até o fim do período pago.
      </p>
      <h2>Preços e reajustes</h2>
      <p>
        Os preços vigentes aparecem na página de planos. Podemos alterá-los com aviso de pelo menos 30 dias, enviado ao e-mail das faturas. O novo
        preço vale a partir da renovação seguinte ao aviso; se não concordar, você pode cancelar antes dela sem custo.
      </p>
      <h2>Disponibilidade e responsabilidade</h2>
      <p>
        Trabalhamos para manter o serviço disponível e seguro, mas ele pode ficar fora do ar por manutenção ou falhas de provedores de
        infraestrutura, e não há garantia de funcionamento ininterrupto. Recomendamos exportar seus dados periodicamente.
      </p>
      <p>
        Na extensão permitida pela lei, o OrçaFlow{byOperator} não responde por lucros cessantes ou danos indiretos, nem pelo conteúdo, valores e
        condições dos orçamentos emitidos pelos usuários, e a responsabilidade total fica limitada ao valor pago pelo serviço nos 12 meses
        anteriores ao fato. Essa limitação não se aplica a danos causados por dolo ou culpa grave, nem afasta direitos do consumidor que a lei
        não permite limitar.
      </p>
      <h2>Equipe</h2>
      <p>
        O dono da conta e os administradores podem convidar pessoas para a empresa, dentro do limite de usuários do plano. Quem convida é responsável por
        dar acesso apenas a quem deve ver os dados da empresa e pode remover esse acesso a qualquer momento.
      </p>
      <h2>Encerramento</h2>
      <p>Você pode exportar seus dados e excluir sua conta a qualquer momento. Podemos suspender contas que violem estes termos.</p>
      <h2>Alterações e foro</h2>
      <p>
        Podemos atualizar estes termos; mudanças relevantes são avisadas por e-mail ou no aplicativo antes de valer. Estes termos seguem a lei
        brasileira. Fica eleito o foro da comarca de {site.forum ?? "sede do operador"}, ressalvado o direito do consumidor de propor ação no foro
        do seu domicílio.
      </p>
    </LegalPage>
  );
}
