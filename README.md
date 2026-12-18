# Minha Oficina

PWA multiusuário para mecânicos cadastrarem ferramentas, consultarem o
inventário pelo celular ou computador e gerarem relatórios em PDF.

## Executar localmente

É necessário ter o Node.js 20 ou mais recente.

```powershell
node server.js
```

Depois, abra `http://localhost:4173`.

Para criar o primeiro dono numa instalação sem usuários, configure um código
aleatório com pelo menos 32 caracteres e desative os dados de teste:

```powershell
$env:OWNER_SETUP_KEY = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:DEV_SEED_ENABLED = "false"
npm start
```

Na tela **Crie a conta do dono**, informe o código, seu nome, e-mail e uma
senha de 12 a 128 caracteres diferente do código. Depois da criação, a tela
volta a oferecer o login normal. Remova a variável após concluir a configuração.

## Recursos

- Cadastro e login de usuários
- Senhas protegidas com `scrypt`
- Inventário separado por usuário
- Cadastro, edição e exclusão de ferramentas
- Foto, data de aquisição, valor, categoria e número de série
- Busca e filtro por categoria
- Dados do mecânico
- Relatório formatado para imprimir ou salvar em PDF
- Painel público para TV com fila, aviso e vídeos
- Upload de vídeos do computador do gestor e links do YouTube
- Controle para reproduzir vídeos com som ou mudo
- Botão de tela cheia no painel da TV
- PWA instalável no celular e computador
- Cache da interface para abertura básica sem conexão
- Troca da própria senha e redefinição administrativa pelo gestor
- Exportação manual de segurança por oficina ou da plataforma
- Termos de uso e política de privacidade acessíveis no app
- Testes automáticos dos fluxos críticos

## Instalar no celular

O app precisa estar publicado com HTTPS.

- Android/Chrome: abra o site e toque em **Instalar aplicativo**
- iPhone/Safari: abra o site, toque em **Compartilhar** e depois em
  **Adicionar à Tela de Início**

Quando instalado, o app abre sem a barra normal do navegador.

## Publicar online com Render

O arquivo `render.yaml` configura um serviço web Node.js para testes no plano
gratuito. Nesse plano, os arquivos são temporários e podem ser apagados em
reinicializações ou novos deploys.

1. Envie este projeto para um repositório no GitHub.
2. No Render, escolha **New > Blueprint**.
3. Conecte o repositório e aplique o Blueprint.
4. Ao finalizar, o Render fornecerá um endereço HTTPS instalável como PWA.

Antes do uso com clientes reais, configure disco persistente ou banco de dados
para não perder contas, serviços, fotos e inventários quando o servidor reiniciar.

Para configurar o primeiro dono no Render, defina `OWNER_SETUP_KEY` com um
código aleatório exclusivo e mantenha `DEV_SEED_ENABLED=false`. Use armazenamento
persistente para conservar a conta após reinicializações. Depois de criar a
conta, remova `OWNER_SETUP_KEY` do ambiente.

### Persistência do ambiente de desenvolvimento

No projeto de desenvolvimento do Supabase, abra **Connect → Session pooler**
e copie a URI de conexão. Substitua o campo da senha pela senha do banco,
codificando caracteres reservados da URL quando necessário. No Render, use
**Environment** do serviço `minha-oficina-dev` para definir:

- `STORAGE_BACKEND=postgres`
- `DATABASE_URL` com a URI do **Session pooler**, salva como segredo
- `DEV_SEED_ENABLED=false`

Use **Save only** para salvar as variáveis antes de publicar a versão com
suporte a PostgreSQL. O servidor cria o esquema privado `minha_oficina_dev` na
primeira inicialização. A conta de conexão precisa poder criar esse esquema e
suas tabelas. O endpoint `/api/health` deve indicar `storage: "postgres"` após o
deploy. Em seguida, crie uma ordem fictícia, faça um novo deploy e confira se
os mesmos usuários e a ordem continuam disponíveis.

O primeiro uso do PostgreSQL cria um armazenamento vazio. O JSON temporário do
Render e os vídeos que já estavam no disco local precisam de migração à parte
para serem preservados. Exporte os dados de teste que precisar consultar
antes da troca. A exportação do app exclui as credenciais. Novos cadastros,
serviços, fotos e vídeos passam a ser gravados no PostgreSQL.

### Consulta de placa

Para consultar a ficha técnica pela placa usando o mesmo endpoint agrupado do
Óleo Certo, configure estas variáveis no serviço de desenvolvimento do Render:

```text
VEHICLE_API_PROVIDER=apibrasil-agrupados
VEHICLE_API_URL=https://gateway.apibrasil.io/api/v2/consulta/veiculos/credits
VEHICLE_API_KEY=sua-chave-da-api-brasil
VEHICLE_API_HOMOLOG=true
```

A consulta solicita o bloco `agregados-propria` e mostra os campos preenchidos
em **Ficha do veículo**. A homologação mostra dados fictícios, sem gravá-los ou
preencher o formulário. Use `VEHICLE_API_HOMOLOG=false` somente depois de confirmar
o acesso e as condições da conta para consultas reais. Mantenha a chave no
Render. O preenchimento manual continua disponível.

### Explicação de códigos OBD2 com Gemini

Crie uma chave em [Google AI Studio](https://aistudio.google.com/api-keys) em um
projeto no nível gratuito, sem cobrança ativa. Adicione a chave como
`GEMINI_API_KEY` nas variáveis de ambiente de `minha-oficina-dev` no Render.
O servidor usa `gemini-3.1-flash-lite`, com uma tentativa via `gemini-3.5-flash-lite`
quando ocorre uma falha temporária. Os dois modelos oferecem acesso no nível
gratuito do Gemini, e a chave fica no ambiente do servidor.

No painel do Mecânico Autônomo, abra **Códigos OBD2** e digite `P0300` para
testar. Apenas o código digitado é enviado ao Google junto das instruções fixas
da ferramenta. Cada explicação recebida com sucesso fica salva por código e é
reutilizada por todos os mecânicos autônomos do ambiente, sem prazo de expiração.
No Render com `STORAGE_BACKEND=postgres`, as explicações sobrevivem a reinícios
e deploys. No modo local `file`, ficam em um arquivo ao lado de `DATA_FILE`.
Consultas a códigos novos têm limite de frequência para poupar a cota do projeto.

### Uso de APIs

Na **Tabela de Óleo** do Mecânico Autônomo Premium, **Confirmar pelo chassi**
aparece quando a pesquisa pede mais dados. A opção usa o Decodificador de Chassi
da APIBrasil com a credencial veicular existente e requer acesso a
consultas reais. Quando a ficha da placa contém o chassi, o servidor reaproveita
esse dado. O Gemini recebe somente a identificação técnica. A cobrança da
consulta por chassi segue o serviço ativo na conta da APIBrasil.

Para habilitar a busca online de óleo, configure `TAVILY_API_KEY` no servidor
com uma chave do [plano gratuito do Tavily](https://www.tavily.com/pricing).
Cada tentativa pode fazer até duas buscas básicas. Para Chevrolet, Fiat, Ford e
Volkswagen, a primeira consulta procura até seis resultados nos sites das montadoras.
A pesquisa ampliada avalia até 12 resultados e seleciona até seis fontes adicionais
para análise, priorizando menções à troca do filtro. Para veículos com uma
cópia do manual já catalogada, o servidor pode solicitar a extração dos trechos
técnicos dessa cópia ao Tavily.
O servidor envia os trechos encontrados ao Gemini para análise usando
`GEMINI_API_KEY` e mostra os links das fontes citadas. Placa e chassi ficam
fora das duas chamadas.

Para complementar a busca com resultados do Google, configure `SERPAPI_API_KEY`
somente no servidor, com a [chave de uma conta Free](https://serpapi.com/manage-api-key).
Antes de pesquisar, o servidor confere o plano gratuito e o saldo pela
[Account API](https://serpapi.com/account-api). Se a verificação falhar, a
consulta complementar é interrompida. Não grave a chave em código ou logs.

Depois do Tavily, a pesquisa é ampliada se ainda faltarem fontes ou a
capacidade com filtro. O botão **Ampliar com Google Search** também permite
fazer uma busca separada, inclusive quando o manual já confirmou a quantidade.
Cada ampliação solicita uma busca ao SerpApi. O Tavily pode extrair os
trechos dos manuais e o Gemini analisa as fontes sem usar a ferramenta de
busca do Gemini. Sem `SERPAPI_API_KEY`, o botão mantém a integração anterior.

Para verificar a Tracker 2026 sem consultar a placa, execute
`node scripts/check-tracker.js` com a chave do SerpApi no ambiente do processo.
Com apenas essa chave, o teste confere os resultados do Google. Com as três
chaves configuradas, ele testa também a leitura das fontes e a resposta do Gemini.

No menu **Uso de APIs**, o dono acompanha por mês as chamadas ao Gemini, os
tokens informados em `usageMetadata` e as respostas OBD2 reaproveitadas. A APIBrasil
mostra as chamadas de placa, os resultados e o reaproveitamento de fichas pelo
Minha Oficina. O saldo e os valores efetivamente cobrados ficam no painel da
APIBrasil. A contagem começa quando esta versão entra em operação e usa o fuso
`America/Sao_Paulo`. Os totais são agregados por mês, provedor, modelo e resultado,
sem gravar placas, códigos consultados ou credenciais nesse painel.

### Notificações estáveis

Gere um par de chaves uma única vez:

```powershell
npm run generate:vapid
```

Cadastre os dois valores apresentados no ambiente do Render:

```text
VAPID_PUBLIC_KEY=valor-gerado
VAPID_PRIVATE_KEY=valor-gerado
```

Não salve a chave privada no GitHub. Sem essas variáveis, o app ainda gera chaves
temporárias, mas notificações existentes podem parar após uma reinicialização.

### Ambiente de teste

`DEV_SEED_ENABLED=true` mantém a rota de dados de teste disponível. Antes de
receber clientes reais, altere para `false` no Render. A rota também exige o valor
de `DEV_SEED_KEY`.

### Testes automáticos

Execute:

```powershell
npm test
```

Os testes cobrem proteção da rota de testes, login e permissões, localização,
fila, despacho, aceite de serviço, troca de senha e exportação de segurança.

## Próximos passos para produção

- Trocar o modo gratuito por disco persistente ou banco de dados
- Armazenamento de vídeos/fotos em serviço próprio
- Recuperação de senha por e-mail
- Confirmação de e-mail
- Banco de dados gerenciado, como PostgreSQL
- Armazenamento de fotos em serviço próprio
- Backup automático
- Revisão jurídica final dos termos de uso e da política de privacidade
