# Grimório D&D 2024

Construtor de grimório pessoal baseado no **Livro do Jogador (D&D 2024)**, em português.
Inspirado no site *magias5e*, recriado com as **390 magias atualizadas de 2024**.

> 🔗 **Acesse online:** https://shiruikhan.github.io/grimorio-dnd-2024/
> 📱 Funciona bem no celular — ótimo como consulta rápida durante o jogo.

## Como usar
Use a **versão online** no link acima, ou baixe e abra `index.html` no navegador (duplo clique).
**Não precisa de internet nem servidor** — funciona offline depois de carregado.

## Funcionalidades
- **8 classes conjuradoras**: Bardo, Bruxo, Clérigo, Druida, Feiticeiro, Guardião, Mago, Paladino.
- **Filtros**: por círculo (truque a 9º), escola, ritual, concentração e "só do grimório".
- **Busca** por nome.
- **Grimório pessoal**: clique na estrela (☆/★) para marcar as magias conhecidas. Salvo automaticamente no navegador (um grimório por classe).
- **Ilustrações** (geradas com IA no ComfyUI): cada magia abre com um frontispício que se dissolve na página, e a lista mostra um medalhão com a miniatura, no anel da cor da escola. Magias ainda sem arte mostram só o ponto da escola.
- **Detalhes completos** de cada magia: conjuração, alcance, componentes, duração e descrição integral.
- **Dano em destaque**: magias que causam dano ganham um bloco próprio com os dados e o tipo (ex.: **8d6 Ígneo**), a salvaguarda ou o ataque, e a escada de dano por círculo de espaço (ou por nível de personagem, nos truques). Cada trecho de dano no texto e nas cartas impressas aparece na mesma cor, e no modo "Só do grimório" o dano aparece na própria lista.
- **Ficha simplificada** (botão 🧙 Ficha): nome, nível e atributos do personagem. Calcula automaticamente (regras 2024) proficiência, CD de magia, ataque mágico, truques e magias preparadas permitidos e espaços de magia por círculo — com caixinhas de uso e botão de descanso longo. Tem exportação própria em folha A4 imprimível.
- **Talentos de conjuração** na ficha: Iniciado em Magia (repetível), Conjurador Ritualista, Telecinético, Telepático, Tocado Pelas Sombras e Tocado Por Fadas ajustam os limites de truques e magias preparadas (✦ indica bônus de talento).
- **Salvaguardas e perícias** na ficha: as salvaguardas da classe já vêm marcadas; clique nas perícias para alternar ○ sem proficiência → ● proficiente → ★ especialização, com bônus e Percepção Passiva calculados na hora.
- **Imprimir / PDF**: gera uma folha limpa só com as magias do seu grimório (botão Imprimir → "Salvar como PDF").
- **Exportar / Importar** o grimório em `.json` para backup ou levar para outro computador.

## Estrutura
```
grimorio/
├── index.html          página principal
├── css/style.css       estilos
├── js/app.js           lógica do grimório
├── js/dano.js          lê o dano do texto de cada magia (bloco "Dano" e destaque no texto)
├── js/ficha.js         ficha de personagem simplificada
├── data/
│   ├── magias.js       dados carregados pela página
│   ├── magias.json     mesmos dados em JSON puro (fonte da verdade)
│   ├── classes.js      tabelas de conjuração por classe (D&D 2024)
│   └── talentos.js     talentos que alteram truques/magias preparadas
└── tools/
    ├── verificar-dados.js   confere/regera os dados das magias (só para edição)
    ├── gerar-imagens.py     gera as ilustrações das magias no ComfyUI (img/magias/<slug>.webp)
    ├── imagens-magias.json  descrição visual (inglês) de cada magia usada nos prompts
    ├── indexar-imagens.py   gera as miniaturas (img/magias/mini) e data/imagens.js; roda sozinho no fim do gerar-imagens.py
    └── conferir-dano.js     lista o dano que js/dano.js extraiu de cada magia
```

## Observações
- Os dados foram transcritos do Livro do Jogador (2024) para uso pessoal.
- O grimório fica salvo no navegador (localStorage). Use **Backup** antes de limpar o histórico do navegador.
- O `localStorage` é por navegador/dispositivo: use **Backup** / **Restaurar** (`.json`) para levar suas magias de um lugar para outro.
- Para editar/adicionar magias, ajuste `data/magias.json` (a fonte da verdade) e regenere `data/magias.js` com `node tools/verificar-dados.js --gerar`. Sem argumento, o script só confere: sincronia entre os dois arquivos, campos obrigatórios preenchidos, escolas/classes/círculos válidos, nomes únicos e coerência de `comp_v`/`comp_s`/`comp_m`/`material` com a string `componentes`. Ele não é usado pelo site — o Node só é necessário para editar os dados.
- O bloco "Dano" não tem campo próprio nos dados: `js/dano.js` lê o texto da descrição. Depois de adicionar ou editar magias, rode `node tools/conferir-dano.js` (ou `node tools/conferir-dano.js --sem` para ver as que citam dano mas ficaram sem bloco) e confira se a redação nova foi entendida.

## Aviso legal e conteúdo
Este é um **projeto pessoal**, mas qualquer pessoa é livre para usar, baixar e imprimir. 🙂

As magias aqui reunidas referem-se ao **Livro do Jogador de _Dungeons & Dragons_ (edição 2024)**. O **conteúdo das magias** (nomes, descrições e regras) provavelmente pertence à **Wizards of the Coast** — eu apenas o reorganizei e o distribuo de uma forma agradável para leitura e impressão. Este projeto **não é oficial** e não é afiliado nem endossado pela Wizards of the Coast, e **não tem fins comerciais**.

*Dungeons & Dragons*, *D&D* e os nomes relacionados são marcas da Wizards of the Coast. Se você detém os direitos e deseja a remoção de algo, basta abrir uma *issue* neste repositório.

O **código** deste site (HTML/CSS/JS) é open-source sob a licença **MIT** (veja o arquivo [`LICENSE`](LICENSE)) — fique à vontade para copiar, adaptar e reutilizar. _A licença MIT cobre apenas o código, **não** o conteúdo das magias._
