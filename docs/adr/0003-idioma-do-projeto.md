# Português no texto, nomes no código no idioma de cada arquivo

O time, o cliente e o vocabulário do domínio (Visitante, Facilitador, Ambiente, Cena original, no `GLOSSARY.md`) são em português. Por isso comentários, documentação, interface, issues e PRs são escritos em português. Nos nomes do código (funções, variáveis, componentes), o projeto já é misturado: `engine.js`, `editor.js`, `components.js` e `tools/server.js` usam inglês, o `sw.js` usa português e o `app.js` tem os dois. Decidimos não padronizar: cada arquivo mantém o idioma que já usa, e um arquivo novo escolhe um idioma e fica nele. Renomear tudo para um idioma só mexeria em quase todo o código sem mudar nada para o Visitante.

## Considered Options

- **Todos os nomes em inglês**: o padrão mais comum, mas exige renomear o `sw.js` e partes do `app.js`, e os termos do domínio viram traduções que o glossário não usa (Ambiente → `env`, Facilitador → ?).
- **Todos os nomes em português**: aproxima o código do glossário, mas exige renomear `engine.js`, `editor.js`, `components.js` e `server.js`, e os nomes convivem com as APIs do A-Frame e do three.js, que são em inglês.

## Consequences

- Num mesmo arquivo não se misturam idiomas em código novo: quem altera `app.js` segue o idioma do trecho em volta.
- Termos do domínio nos comentários usam a grafia do `GLOSSARY.md`, mesmo quando o nome no código está em inglês (por exemplo, `loadEnvList` carrega a lista de Ambientes publicados).
- As mensagens de commit seguem hoje o formato `feat:`/`fix:` em inglês. Esta decisão não trata delas.
