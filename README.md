# Gestor de Aquisições - Laboratório Oficinas 4.0

Protótipo local para leitura e higienização de planilhas de compras desorganizadas via Inteligência Artificial (**Google Gemini 1.5 Flash**), comparação automática de até 3 orçamentos e exportação padronizada em **Markdown (`.md`)** e **PDF Oficial A4 (`@media print`)**.

---

## 1. Pré-requisitos e Instalação

Certifique-se de ter o **Node.js** (versão 18+ recomendada) instalado em sua máquina.

No terminal, dentro da pasta do projeto (`antigravity-orcamentos-lab4`), execute:

```bash
npm install
```

---

## 2. Configuração de Segurança Local (`.env.local`)

O sistema lê a chave da API do Google Gemini exclusivamente a partir do arquivo `.env.local` na raiz do projeto:

1. Abra o arquivo `.env.local` na raiz do projeto.
2. Substitua o valor de `VITE_GEMINI_API_KEY` pela sua chave gerada no Google AI Studio:

```env
VITE_GEMINI_API_KEY=AIzaSySuaChaveRealDoGeminiAqui...
```

---

## 3. Executando em Ambiente de Desenvolvimento (`localhost`)

Após configurar o `.env.local`, inicie o servidor Vite:

```bash
npm run dev
```

O sistema estará disponível em `http://localhost:5173`.
