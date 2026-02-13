# Welcome to your Lovable project

## Login por telefone (sem e-mail)

Este projeto usa **Supabase Auth (email/senha)** por baixo, mas a UI foi ajustada para **telefone + senha**.

Como funciona:
- O app cria um e-mail "interno" a partir do telefone (ex.: `19999999999@leticia.local`).
- O telefone real fica salvo em `profiles.telefone`.

### Importante (Supabase)
Se o seu projeto Supabase estiver com **confirmação de e-mail obrigatória**, o cadastro com e-mail interno não vai conseguir confirmar.
Para fluxo "cadastro e já usar", desative a confirmação de e-mail em:
`Authentication -> Providers -> Email -> Confirm email` (desmarcar).

## Conta Admin (bootstrap)

Para manter o painel admin protegido por RLS (tabela `user_roles`), existe uma migration que cria a RPC:
`public.bootstrap_admin(secret text)`.

Regra:
- Se a pessoa logar com o telefone **1998908-3955** e a senha **14082012**, o app chama a RPC e adiciona o papel `admin` ao usuário.

> Arquivo da migration: `supabase/migrations/20260213220000_bootstrap_admin.sql`

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
