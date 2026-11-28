# System Design — MaraGames App

Documento de referência de arquitetura usando este projeto como modelo didático.
Cada seção explica **o que um system design deve conter** e como o MaraGames aplica o conceito.

---

## 1. Checklist de um System Design

| Seção | Pergunta que responde | Neste projeto |
|---|---|---|
| Requisitos | O que o sistema faz? Quem usa? | 3 perfis: admin, gestor, aluno |
| Contexto (C4 L1) | Quais sistemas externos conversam com o app? | Supabase Auth, Postgres, ui-avatars |
| Containers (C4 L2) | Quais blocos internos existem e como se conectam? | Screens → Controllers → lib/supabase |
| Modelo de dados | Quais entidades e relações existem? | instituicao, gestor, aluno, admin |
| Fluxos | Como cada caso de uso percorre o sistema? | login, cadastro, dúvida |
| Autorização (RBAC) | Quem pode acessar o quê? | RoleGate + useRequireRole |
| Segurança | Como autentica e isola dados? | JWT Supabase + escopo por instituicao_id |
| Falhas | O que acontece se algo cair? | estados de erro/carregando, retry |
| Deploy | Onde roda? | EAS Build / Expo (iOS, Android, Web) |

---

## 2. Requisitos

### Funcionais

- Admin cadastra instituições, gestores e alunos.
- Admin lista instituições com contagem de gestores e alunos.
- Admin e gestor visualizam o dashboard de uma instituição (métricas, ranking, dificuldades).
- Aluno visualiza o próprio perfil (XP, nível, rank, trilhas) e envia dúvidas.
- Qualquer perfil autenticado visualiza o ranking, com escopo por instituição quando aplicável.

### Não funcionais

- Mobile-first, multiplataforma (iOS, Android, Web) via Expo / React Native.
- Autenticação por e-mail e senha.
- Isolamento de dados por instituição.
- Feedback de carregamento e erro em todas as telas de dados.

---

## 3. Diagrama de Contexto (C4 Nível 1)

```mermaid
flowchart LR
    Admin([Admin MaraGames])
    Gestor([Gestor da Instituição])
    Aluno([Aluno])

    subgraph Sistema["MaraGames App"]
        App["App mobile/web<br/>Expo + React Native"]
    end

    SupaAuth["Supabase Auth<br/>e-mail + senha"]
    SupaDB[("Postgres<br/>Supabase")]
    Avatar["ui-avatars.com<br/>avatar por nome"]

    Admin -->|"cadastra instituições, gestores e alunos"| App
    Gestor -->|"vê métricas, ranking e gestores"| App
    Aluno -->|"vê perfil, XP, rank e envia dúvidas"| App

    App -->|"signIn / signUp / signOut"| SupaAuth
    App -->|"REST queries via supabase-js"| SupaDB
    App -->|"GET avatar"| Avatar
    SupaAuth -.->|"emite sessão JWT"| App
```

---

## 4. Arquitetura em Containers / Camadas (C4 Nível 2)

Mostra o padrão do projeto: **Screen → Controller (hook) → lib/Supabase**.

```mermaid
flowchart TB
    subgraph Client["Cliente: App Expo (iOS / Android / Web)"]
        direction TB

        subgraph Apresentacao["Camada de Apresentação - src/app"]
            Screens["Screens<br/>login, register, institutions,<br/>institution, managers, rank, profile"]
            Components["Componentes reutilizáveis<br/>Button, Input, Card, RoleGate, Pagination"]
        end

        subgraph Estado["Estado Global"]
            AuthCtx["AuthContext<br/>session + usuario + carregando"]
            Guard["useRequireRole + homePorPerfil<br/>guarda de rota por perfil"]
        end

        subgraph Logica["Camada de Lógica - src/controllers"]
            Controllers["Controllers (hooks)<br/>login, register, rank, institutions,<br/>institution, managers, alunoDetalhe, studentQuestion"]
        end

        subgraph Infra["Camada de Infra - src/lib"]
            SupaLib["supabase.ts<br/>2 clients: sessão e cadastro"]
            AuthLib["auth.ts<br/>resolvePerfil por e-mail"]
        end
    end

    SupaAuth["Supabase Auth"]
    SupaDB[("Postgres")]

    Screens --> Components
    Screens --> Controllers
    Screens --> AuthCtx
    Screens --> Guard
    Guard --> AuthCtx
    Controllers --> AuthCtx
    Controllers --> SupaLib
    Controllers --> AuthLib
    AuthCtx --> AuthLib
    AuthCtx --> SupaLib
    SupaLib --> SupaAuth
    SupaLib --> SupaDB
```

**Decisão de design:** o `AuthContext` é a única fonte de verdade da sessão. Os controllers não guardam sessão, apenas executam consultas. Isso é *single source of truth*.

---

## 5. Modelo de Dados (ER)

```mermaid
erDiagram
    AUTH_USERS ||--o| ADMIN_MARAGAMES : "email"
    AUTH_USERS ||--o| GESTOR_INSTITUICAO : "email"
    AUTH_USERS ||--o| ALUNO_INSTITUICAO : "email"
    INSTITUICAO ||--o{ GESTOR_INSTITUICAO : "1 N"
    INSTITUICAO ||--o{ ALUNO_INSTITUICAO : "1 N"

    AUTH_USERS {
        uuid id PK
        string email
        string encrypted_password
    }
    ADMIN_MARAGAMES {
        bigint id PK
        string nome
        string email
        boolean ativo
    }
    INSTITUICAO {
        bigint id PK
        string nome
        string email
        string tipo
    }
    GESTOR_INSTITUICAO {
        bigint id PK
        bigint instituicao_id FK
        string nome
        string email
    }
    ALUNO_INSTITUICAO {
        bigint id PK
        bigint instituicao_id FK
        string nome
        string email
        int xp
        int nivel
        int trilhas_completas
        int trilhas_andamento
        text duvidas
    }
```

**Trade-off:** o vínculo `auth.users` ↔ tabelas de perfil é feito **por e-mail**, não por FK.
Isso simplifica o cadastro (feito pelo admin), mas e-mail não é uma chave estável.
Em produção, avaliar usar `user_id uuid` como FK.

---

## 6. Fluxo: Login

```mermaid
sequenceDiagram
    actor U as Usuário
    participant S as LoginScreen
    participant C as useLoginController
    participant A as Supabase Auth
    participant DB as Postgres
    participant AC as AuthContext

    U->>S: informa e-mail e senha
    S->>C: login()
    C->>C: valida campos obrigatórios
    C->>A: signInWithPassword
    A-->>C: sessão JWT ou erro
    C->>DB: resolvePerfil(email)<br/>admin → gestor → aluno
    DB-->>C: perfil + instituicaoId
    alt perfil não encontrado
        C->>A: signOut()
        C-->>S: erro de perfil não autorizado
    else perfil válido
        C-->>S: status sucesso + perfil
        A-->>AC: onAuthStateChange
        S->>S: router.replace(homePorPerfil(perfil))
    end
```

---

## 7. Fluxo: Cadastro (feito pelo Admin)

```mermaid
sequenceDiagram
    actor Admin
    participant R as RegisterScreen
    participant C as useRegisterController
    participant A as Supabase Auth (client isolado)
    participant DB as Postgres

    Admin->>R: escolhe aba Instituição / Gestor / Aluno
    R->>C: cadastrar(role, emailsExistentes)
    C->>C: valida nome, email, senha, tipo e duplicidade
    alt role = instituição
        C->>DB: insert instituicao
    else role = gestor ou aluno
        C->>A: signUp(email, senha)
        A-->>C: usuário criado
        C->>DB: insert gestor_instituicao / aluno_instituicao
        C->>A: signOut() para não logar como o novo usuário
    end
    DB-->>C: registro criado
    C-->>R: sucesso ou erro
```

**Decisão de design:** existe um `supabaseCadastro` separado com `persistSession: false`.
Sem isso, ao criar a conta do aluno o admin seria deslogado.

---

## 8. Autorização por Perfil (RBAC)

```mermaid
flowchart TD
    L[Login OK] --> P{resolvePerfil}
    P -->|admin| AH["Home: /institutions"]
    P -->|gestor| GH["Home: /institution"]
    P -->|aluno| SH["Home: /profile"]

    AH --> R1["/register (admin)"]
    AH --> R2["/institutions (admin)"]
    AH --> R3["/institution?id (admin)"]
    AH --> R4["/managers?id (admin)"]
    R2 --> R3
    R3 --> R5["/rank"]
    R3 --> R4

    GH --> G1["/institution (gestor)"]
    GH --> G2["/managers (gestor)"]
    GH --> G3["/rank (gestor)"]

    SH --> S1["/profile (aluno, só o próprio)"]
    SH --> S2["/rank (aluno - escopo da instituição)"]
```

| Rota | admin | gestor | aluno |
|---|---|---|---|
| `/register` | Sim | Não | Não |
| `/institutions` | Sim | Não | Não |
| `/institution` | Sim (por `id`) | Sim (só a sua) | Não |
| `/managers` | Sim | Sim (só a sua) | Não |
| `/rank` | Sim (geral) | Sim (instituição) | Sim (instituição) |
| `/profile` | Sim | Sim | Sim (só o próprio) |

**Importante:** `RoleGate` + `useRequireRole` rodam no cliente e servem para **UX**, não para segurança.
A segurança real precisa estar no banco, via **RLS (Row Level Security)**.

---

## 9. Fluxo: Aluno envia dúvida

```mermaid
sequenceDiagram
    actor Aluno
    participant F as StudentQuestionForm
    participant C as useStudentQuestionController
    participant A as Supabase Auth
    participant DB as Postgres

    Aluno->>F: digita a dúvida
    F->>C: submitQuestion()
    C->>C: valida vazio e limite de 1000 chars
    C->>A: getUser()
    A-->>C: email autenticado
    C->>DB: select aluno por email
    DB-->>C: aluno + duvidas atuais
    C->>DB: update duvidas com concatenação<br/>condição otimista is/eq no valor antigo
    DB-->>C: id atualizado
    C-->>F: sucesso
```

**Otimistic locking:** o `update` só aplica se `duvidas` ainda for o valor lido,
evitando sobrescrever uma dúvida enviada em outra sessão.

---

## 10. Segurança

- Autenticação delegada ao Supabase Auth (JWT com refresh token).
- Guarda de rota no cliente (`RoleGate`) apenas para experiência do usuário.
- Autorização real deve ser imposta no Postgres com RLS. Exemplo de políticas esperadas:
  - Aluno lê/atualiza apenas o próprio registro em `aluno_instituicao`.
  - Gestor lê apenas registros cujo `instituicao_id` seja o seu.
  - Admin lê tudo; escrita de cadastro restrita ao admin.
- Os clients usam apenas a chave publicável (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
  A `service_role` nunca pode ir para o app.

---

## 11. Falhas e Resiliência

- Todas as consultas tratam os três estados: `carregando`, `erro`, `vazio`.
- Telas com erro oferecem ação de "Tentar novamente".
- Cadastro e envio de dúvida validam duplicidade e concorrência antes de escrever.
- Ponto de melhoria: adicionar timeout/retry com backoff e telemetria de erros.

---

## 12. Escalabilidade e Trade-offs

| Decisão | Vantagem | Custo |
|---|---|---|
| Expo + React Native | Um código para iOS, Android e Web | Dependência do ecossistema Expo |
| Supabase como BaaS | Auth + banco + REST prontos, rápido de entregar | Menos controle sobre backend |
| Lógica em controllers (hooks) | Testável e separada da UI | Sem camada de API própria |
| Vínculo de perfil por e-mail | Cadastro simples pelo admin | E-mail não é chave estável |
| Ranking calculado no cliente | Simples, sem backend extra | Não escala para muitos alunos (preferir view/RPC paginada) |
| Filtro por instituição no cliente | Poucas linhas de código | Precisa de RLS para ser seguro |

---

## 13. Deploy

- Builds e envio às lojas via **EAS Build / EAS Submit**.
- Atualizações OTA via **EAS Update**.
- Variáveis de ambiente do app: `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

---

## 14. Como visualizar os diagramas

- Cole cada bloco em https://mermaid.live, ou
- Instale a extensão **Markdown Preview Mermaid Support** no VS Code e abra este arquivo.
