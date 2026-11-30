# Publicar o Minha Oficina

Siga esta ordem:

1. Conta no GitHub
2. Conta no Render
3. Subir o projeto para o GitHub
4. Conectar o GitHub no Render
5. Usar disco persistente
6. Comprar domínio, se quiser

## 1. Criar conta no GitHub

1. Acesse `https://github.com`.
2. Clique em **Sign up**.
3. Crie sua conta e confirme o e-mail.

## 2. Criar conta no Render

1. Acesse `https://render.com`.
2. Clique em **Get Started** ou **Sign Up**.
3. Entre usando sua conta do GitHub, se possível.

## 3. Subir o projeto para o GitHub

O jeito recomendado é instalar o Git:

1. Baixe em `https://git-scm.com/download/win`.
2. Instale usando as opções padrão.
3. Reinicie o terminal ou o computador.
4. Abra o PowerShell nesta pasta do projeto.
5. Rode:

```powershell
git init
git add .
git commit -m "Primeira versão do Minha Oficina"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/minha-oficina.git
git push -u origin main
```

Antes disso, crie no GitHub um repositório vazio chamado `minha-oficina`.

### Alternativa sem instalar Git

Use o upload pelo site:

1. No GitHub, crie um repositório vazio chamado `minha-oficina`.
2. Clique em **Add file > Upload files**.
3. Envie os arquivos e pastas do projeto.
4. Não envie a pasta `data/store.json`, se ela existir.

Arquivos que devem ir:

- `.gitignore`
- `app.js`
- `favicon.png`
- `apple-touch-icon.png`
- `icon-192.png`
- `icon-512.png`
- `icon-maskable.png`
- `index.html`
- `manifest.webmanifest`
- `package.json`
- `README.md`
- `PUBLICAR.md`
- `render.yaml`
- `server.js`
- `service-worker.js`
- `styles.css`
- pasta `data` com `.gitkeep`

## 4. Conectar o GitHub no Render

1. No Render, clique em **New +**.
2. Escolha **Blueprint**.
3. Conecte o GitHub.
4. Selecione o repositório `minha-oficina`.
5. O Render vai detectar o arquivo `render.yaml`.
6. Confirme a criação do serviço.

Depois que o serviço for criado, abra **Environment** no Render e troque:

```text
OWNER_SETUP_KEY=gere-um-codigo-aleatorio-com-pelo-menos-32-caracteres
DEV_SEED_ENABLED=false
VEHICLE_API_PROVIDER=apibrasil-agrupados
VEHICLE_API_URL=https://gateway.apibrasil.io/api/v2/consulta/veiculos/credits
VEHICLE_API_KEY=sua-chave-da-api-brasil
VEHICLE_API_HOMOLOG=true
```

Em uma instalação sem usuários, abra o app e preencha **Crie a conta do dono**
com o código, seu nome, e-mail e uma senha diferente, de 12 a 128 caracteres.
Remova `OWNER_SETUP_KEY` após criar a conta. Em armazenamento temporário, a
conta pode desaparecer em reinicializações ou novos deploys.

`DEV_SEED_KEY` protege a rota que recria dados de teste. Se precisar dessa
rota em uma instalação isolada, configure uma chave própria para ela.

`DEV_SEED_ENABLED=true` deixa a rota de teste disponível. Quando iniciar o uso
com clientes reais, altere para `false`.

`VEHICLE_API_KEY` é a chave da API Brasil usada para pesquisar dados do veículo
pela placa. Cole apenas no Render, não salve essa chave no GitHub. Pode colar a
chave pura ou já começando com `Bearer`; o sistema aceita os dois formatos.

### Recriar ambiente de teste

Se o Render gratuito apagar os dados, acesse este endereço trocando
`SEU_CODIGO` pelo valor de `DEV_SEED_KEY`:

```text
https://minha-oficina.onrender.com/api/dev/seed?key=SEU_CODIGO
```

Isso cria uma oficina de teste, um dono, um gestor, três mecânicos, algumas
ferramentas e a fila de presença.

Logins criados:

```text
Dono: dono@minhaoficina.teste
Gestor: gestor@minhaoficina.teste
Mecânicos:
- wanderson@mecanico.teste
- henrique@mecanico.teste
- leo@mecanico.teste

Senha de todos: 12345678
```

Para limpar e recriar os dados de teste do zero, use:

```text
https://minha-oficina.onrender.com/api/dev/seed?key=SEU_CODIGO&reset=1
```

Use essa rota somente em fase de teste. Em produção, remova ou troque a chave
antes de entregar para clientes.

### Fixar as notificações

No computador, execute:

```powershell
npm run generate:vapid
```

Adicione no Render os dois valores apresentados:

```text
VAPID_PUBLIC_KEY=valor-gerado
VAPID_PRIVATE_KEY=valor-gerado
```

Essas chaves devem ser geradas uma única vez e mantidas em segredo. Elas evitam
que os celulares percam a compatibilidade com as notificações após reinícios.

### Baixar uma cópia de segurança

No app, abra **Segurança e dados** e clique em **Baixar cópia de segurança**.
O dono baixa a plataforma completa; cada gestor baixa somente sua oficina.
Guarde o arquivo em local protegido, pois ele contém dados pessoais e operacionais.
Hashes de senha, chaves privadas e assinaturas de notificação não são incluídos.

## Checklist obrigatório antes de receber clientes reais

1. Alterar `DEV_SEED_ENABLED` para `false` no Render.
2. Trocar `DEV_SEED_KEY` e `OWNER_SETUP_KEY` se alguma delas tiver sido exibida ou compartilhada.
3. Contratar armazenamento persistente e configurar `DATA_FILE` e `MEDIA_DIR` no disco.
4. Testar restauração e manter cópias de segurança protegidas, com acesso limitado.
5. Informar nos Termos e na Política de Privacidade o nome ou razão social, CPF/CNPJ e contato do fornecedor.
6. Definir preço, renovação, cancelamento, suporte e prazo de disponibilidade de cada plano.
7. Manter um procedimento para solicitações de acesso, correção, exportação e exclusão de dados.
8. Manter um procedimento de resposta a incidentes de segurança e comunicação aos afetados.

## 5. Usar disco persistente

Para testar de graça, o projeto pode usar `plan: free` e salvar dados em
`/tmp/store.json`. Esse modo é temporário: contas e ferramentas podem sumir
quando o Render reiniciar o serviço.

O mesmo vale para vídeos enviados para o painel TV: no plano gratuito eles são
úteis para teste, mas podem ser apagados quando o serviço reiniciar.

Alguns navegadores de TV bloqueiam reprodução automática com som. Se isso
acontecer, deixe a opção **Reproduzir vídeos sem som** marcada no Painel TV.

Para produção, volte para um plano pago com disco persistente.

Configuração recomendada para produção:

```yaml
plan: starter
envVars:
  - key: DATA_FILE
    value: /var/data/store.json
  - key: OWNER_SETUP_KEY
    value: seu-codigo-secreto
disk:
  name: minha-oficina-data
  mountPath: /var/data
  sizeGB: 1
```

E os dados do app ficam em:

```text
/var/data/store.json
```

Importante: disco persistente normalmente exige plano pago. Não use plano
gratuito sem disco para produção, porque contas e ferramentas podem ser
perdidas quando o servidor reiniciar.

## 6. Comprar domínio depois

Depois que o app estiver funcionando no endereço `onrender.com`, você pode:

1. Comprar um domínio em Registro.br, Hostinger, GoDaddy, Cloudflare Registrar
   ou outro serviço.
2. No Render, abrir o serviço.
3. Ir em **Settings > Custom Domains**.
4. Adicionar seu domínio.
5. Configurar o DNS conforme o Render mostrar.

Você pode começar sem domínio. O endereço do Render já funciona com HTTPS e já
permite instalar a PWA no celular.

## E-mails de conta

Para ativar confirmação de cadastro do Mecânico Autônomo e recuperação de senha, configure no serviço:

- `RESEND_API_KEY`: chave de envio do Resend, mantida como segredo.
- `ACCOUNT_EMAIL_FROM`: remetente de um domínio verificado, por exemplo `Minha Oficina <contas@seudominio.com.br>`.
- `ACCOUNT_EMAIL_ORIGIN`: endereço HTTPS do ambiente que deve abrir os links, por exemplo `https://minha-oficina-dev.onrender.com` no Dev.

Sem essas variáveis, o cadastro mantém o funcionamento anterior e o envio de e-mails fica indisponível. Contas existentes podem confirmar o próprio endereço em **Segurança e dados**. Apenas contas com e-mail confirmado podem pedir redefinição de senha.
