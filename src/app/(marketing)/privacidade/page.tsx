import type { Metadata } from "next";
import { site } from "@/lib/site";
import { LegalPage } from "../legal";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  const contact = site.supportEmail ? <a className="underline" href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a> : "os canais de contato informados no site";
  const byOperator = site.operator !== "OrçaFlow" ? `, oferecido por ${site.operator},` : "";
  return (
    <LegalPage title="Política de privacidade">
      <p>Última atualização: {site.updatedAt}. Esta política explica como o OrçaFlow trata dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>

      <h2>Papéis</h2>
      <p>
        Para os dados da sua conta, o OrçaFlow{byOperator} é <strong>controlador</strong>. Para os dados dos seus clientes que você cadastra nos orçamentos,
        você (a empresa usuária) é o controlador e o OrçaFlow atua como <strong>operador</strong>, tratando esses dados apenas para prestar o serviço.
      </p>

      <h2>Dados que tratamos</h2>
      <ul>
        <li>Conta: nome, e-mail e senha (armazenada de forma criptografada pelo provedor de autenticação).</li>
        <li>Empresa: dados cadastrais, logotipo e preferências comerciais que você informar.</li>
        <li>Clientes, catálogo e orçamentos que você cadastrar. CPF/CNPJ e endereço são opcionais.</li>
        <li>Respostas a orçamentos: nome informado pelo cliente, mensagem, data e hora, navegador e um identificador do IP anonimizado por hash.</li>
        <li>Registros técnicos necessários para segurança e prevenção de abuso.</li>
      </ul>

      <h2>Finalidades e bases legais</h2>
      <ul>
        <li>Prestar o serviço contratado (execução de contrato).</li>
        <li>Garantir a segurança da plataforma e prevenir fraudes (legítimo interesse).</li>
        <li>Cumprir obrigações legais e regulatórias.</li>
      </ul>

      <h2>Inteligência artificial</h2>
      <p>
        Quando você usa a geração com IA, o texto digitado e nomes de itens do seu catálogo são enviados ao provedor de IA (River AI, que executa o modelo DeepSeek) apenas para montar o rascunho.
        Evite incluir dados pessoais sensíveis nessas descrições. O resultado é sempre revisado por você antes de ser salvo.
      </p>

      <h2>Compartilhamento</h2>
      <p>
        Usamos provedores de infraestrutura (hospedagem, banco de dados, autenticação, IA, envio de e-mails, cobrança e monitoramento de erros) que tratam dados em nosso nome. Não vendemos dados pessoais.
        Os avisos por e-mail (quando um cliente responde a um orçamento) são enviados pela Resend e contêm o nome do cliente, a mensagem dele e o título e o valor do orçamento;
        cada usuário pode desativá-los em Configurações → Conta.
        As assinaturas dos planos pagos são cobradas pelo Asaas, que recebe o nome ou razão social, o CPF ou CNPJ e o e-mail informados na contratação;
        dados de cartão são digitados diretamente na página do Asaas e nunca passam pelo OrçaFlow.
        Convites para a equipe guardam o e-mail convidado até serem aceitos, revogados ou expirarem.
        O link público de um orçamento mostra apenas o que está no orçamento; ele pode ser desativado a qualquer momento por você.
      </p>

      <h2>Transferência internacional</h2>
      <p>
        A hospedagem do site, o banco de dados e a autenticação ficam em servidores nos Estados Unidos, e o provedor de IA pode processar os textos fora do Brasil. Relatórios técnicos de erro (sem IP, cookies ou senhas) são enviados ao Sentry, também fora do Brasil.
        Essa transferência é feita para executar o contrato com você (LGPD, art. 33, IX), com provedores que adotam medidas de segurança como criptografia em trânsito e controle de acesso.
      </p>

      <h2>Segurança</h2>
      <p>
        Os dados de cada empresa são isolados no banco por regras de acesso por linha. Links públicos usam tokens aleatórios de 256 bits; o banco guarda o hash do token e uma cópia cifrada, que só o servidor consegue ler, para você copiar o link de novo.
        As comunicações são criptografadas (HTTPS).
      </p>

      <h2>Retenção</h2>
      <p>Mantemos os dados enquanto sua conta estiver ativa. Ao excluir a conta, os dados da empresa são apagados definitivamente, salvo obrigação legal de guarda.</p>

      <h2>Seus direitos</h2>
      <p>
        Você pode acessar, corrigir, exportar (em Configurações → Minha conta → Exportar meus dados) e excluir seus dados (Excluir minha conta) diretamente no sistema.
        Para outras solicitações ou para falar com o encarregado de dados, use {contact}.
      </p>
    </LegalPage>
  );
}
