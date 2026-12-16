import { LegalDoc } from "@/components/landing-vp/LegalDoc";
import { Seo } from "@/components/Seo";

const LAST_UPDATED = "01 de Abril de 2026";
const COMPANY_NAME = "VetzPay";

const sections = [
 {
 id: "introducao",
 title: "1. Introdução",
 content: `A ${COMPANY_NAME} ("nós", "nosso") está comprometida com a proteção dos dados pessoais dos seus usuários. Esta Política de Privacidade descreve como coletamos, utilizamos, armazenamos e protegemos suas informações pessoais, em conformidade com a Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018) e demais legislações aplicáveis.`,
 },
 {
 id: "coleta",
 title: "2. Dados que Coletamos",
 content: `2.1. **Dados de Cadastro**: Nome completo, CPF/CNPJ, e-mail, telefone (WhatsApp), tipo de documento.\n\n2.2. **Dados Financeiros**: Chaves PIX, dados bancários (banco, agência, conta), endereços de carteiras de criptomoedas.\n\n2.3. **Dados de Verificação (KYC)**: Documentos de identidade (RG, CNH, passaporte), comprovante de endereço, selfie com documento.\n\n2.4. **Dados de Transação**: Valores, métodos de pagamento, status, histórico de vendas e saques.\n\n2.5. **Dados Técnicos**: Endereço IP, navegador, sistema operacional, dados de sessão, logs de acesso.\n\n2.6. **Dados de Navegação**: Páginas visitadas, cliques, tempo de permanência, dados de pixels de rastreamento configurados pelo Vendedor.`,
 },
 {
 id: "finalidade",
 title: "3. Finalidade do Tratamento",
 content: `Utilizamos seus dados para:\n\n• **Prestação do serviço**: Criar e gerenciar sua conta, processar transações, realizar saques e entregas.\n• **Verificação de identidade**: Cumprimento das obrigações de KYC e prevenção à lavagem de dinheiro.\n• **Segurança**: Detecção e prevenção de fraudes, análise de risco, blacklists e velocity checks.\n• **Comunicação**: Notificações de transações, alertas de segurança, atualizações da plataforma.\n• **Melhoria contínua**: Análise de métricas e comportamento para otimizar a experiência.\n• **Obrigações legais**: Cumprimento de determinações judiciais, regulatórias ou fiscais.`,
 },
 {
 id: "base-legal",
 title: "4. Base Legal (LGPD)",
 content: `O tratamento dos seus dados é fundamentado nas seguintes bases legais:\n\n• **Execução de contrato** (Art. 7º, V): Processamento de transações e prestação do serviço.\n• **Consentimento** (Art. 7º, I): Coleta de dados de marketing e pixels de rastreamento.\n• **Obrigação legal** (Art. 7º, II): KYC, prevenção à lavagem de dinheiro, obrigações fiscais.\n• **Legítimo interesse** (Art. 7º, IX): Segurança, prevenção de fraudes, melhoria do serviço.\n• **Proteção do crédito** (Art. 7º, X): Análise de risco financeiro.`,
 },
 {
 id: "compartilhamento",
 title: "5. Compartilhamento de Dados",
 content: `Seus dados podem ser compartilhados com:\n\n• **Processadores de pagamento**: Gateways e adquirentes para processamento de transações.\n• **Provedores de infraestrutura**: Serviços de hospedagem, CDN e banco de dados.\n• **Autoridades**: Quando exigido por lei, regulação ou ordem judicial.\n• **Parceiros de verificação**: Serviços de validação de documentos e identidade.\n\nNão vendemos, alugamos ou comercializamos dados pessoais a terceiros para fins de marketing.`,
 },
 {
 id: "seguranca",
 title: "6. Segurança dos Dados",
 content: `Adotamos medidas técnicas e organizacionais para proteger seus dados:\n\n• **Criptografia**: Todas as comunicações utilizam SSL/TLS. Dados sensíveis são criptografados em repouso.\n• **Controle de acesso**: Autenticação robusta, políticas de segurança em nível de linha (RLS), e RBAC hierárquico.\n• **Monitoramento**: Logs de auditoria imutáveis, detecção de anomalias e alertas de segurança.\n• **Backup**: Backups automatizados com redundância geográfica.\n• **Imutabilidade**: Dados KYC (nome, documento, e-mail, telefone) tornam-se imutáveis após a primeira validação para prevenir fraude de identidade.`,
 },
 {
 id: "retencao",
 title: "7. Retenção e Eliminação",
 content: `7.1. Dados de conta ativa são mantidos enquanto durar o relacionamento contratual.\n\n7.2. Após o encerramento da conta, dados financeiros e fiscais são mantidos por 5 (cinco) anos conforme obrigações legais.\n\n7.3. Logs de auditoria são mantidos por tempo indeterminado para fins de segurança.\n\n7.4. Dados de transação são mantidos por no mínimo 5 (cinco) anos.\n\n7.5. Dados dispensáveis são eliminados ou anonimizados quando não mais necessários.`,
 },
 {
 id: "direitos",
 title: "8. Seus Direitos (LGPD)",
 content: `Conforme a LGPD, você tem direito a:\n\n• **Confirmação e acesso**: Saber se tratamos seus dados e acessá-los.\n• **Correção**: Solicitar a correção de dados incompletos ou desatualizados.\n• **Anonimização ou eliminação**: Solicitar a anonimização ou eliminação de dados desnecessários.\n• **Portabilidade**: Solicitar a transferência dos seus dados a outro fornecedor.\n• **Informação sobre compartilhamento**: Saber com quais entidades seus dados foram compartilhados.\n• **Revogação do consentimento**: Revogar o consentimento a qualquer momento.\n• **Oposição**: Opor-se ao tratamento quando baseado em legítimo interesse.\n\nPara exercer seus direitos, entre em contato: **privacidade@vetzpay.com**`,
 },
 {
 id: "cookies",
 title: "9. Cookies e Rastreamento",
 content: `9.1. Utilizamos cookies essenciais para funcionamento da Plataforma (sessão, autenticação).\n\n9.2. Vendedores podem configurar pixels de rastreamento (Facebook, Google, TikTok, Kwai) em seus checkouts para mensuração de conversão.\n\n9.3. Os pixels de terceiros são de responsabilidade do Vendedor que os configura, devendo este obter o consentimento adequado dos Compradores.\n\n9.4. Dados de sessão e preferências são armazenados localmente no navegador.`,
 },
 {
 id: "alteracoes",
 title: "10. Alterações nesta Política",
 content: `10.1. Esta Política pode ser atualizada periodicamente para refletir mudanças nas práticas ou na legislação.\n\n10.2. Notificaremos alterações significativas por e-mail ou através de aviso na Plataforma.\n\n10.3. O uso continuado da Plataforma após a publicação de alterações constitui aceitação da versão atualizada.\n\n10.4. Versões anteriores ficam disponíveis mediante solicitação.\n\n**Encarregado de Proteção de Dados (DPO)**: privacidade@vetzpay.com\n**Foro**: Comarca de São Paulo/SP`,
 },
];

export default function PoliticaDePrivacidade() {
 return (
  <>
  <Seo
   title="Política de Privacidade — VetzPay"
   description="Saiba como a VetzPay coleta, usa e protege seus dados pessoais conforme a LGPD. Transparência total no tratamento de informações."
   path="/politica-de-privacidade"
 />
  <LegalDoc
   title="Política de privacidade"
   updated={LAST_UPDATED}
   sections={sections}
   intro={<p className="vzl-legal-note">Escrita de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).</p>}
   other={{ to: "/termos-de-uso", label: "Termos de uso" }}
  />
  </>
 );
}
