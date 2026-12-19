# Croqui.

Português · [English](README.en.md) · [Español](README.es.md)

Planejador de home office em 3D, para a web. A pessoa informa as medidas do cômodo, posiciona porta, janela e móveis, compara duas alternativas e vê o que cabe antes de comprar.

Este repositório é a versão aberta do Croqui.: o planejador inteiro, sem publicação no ar, sem links de afiliado, sem venda, sem contas de usuário, sem IA e sem servidor. Tudo roda no seu computador, e o código é livre para estudar e mudar (veja [Licença](#licença)).

O nome é "Croqui.", com o ponto final: assim no título, na marca e no rodapé. No meio de uma frase ele aparece sem o ponto ("o Croqui avisa…"). O nome interno `cabe`, que aparece nas chaves do navegador, é o do começo do projeto e continua de propósito.

## Rodar

Precisa do Node 22 ou mais novo.

```bash
npm install
npm run dev
```

Abre em http://localhost:5173. Para testar no celular, use o endereço de rede que aparece no terminal.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes das regras (encaixe, porta, preços, lojas) |
| `npm run build` | Verifica os tipos e gera o site em `dist/` |
| `npm run preview` | Abre o site gerado em `dist/` |

No GitHub, o CI (`.github/workflows/ci.yml`) testa e gera toda branch e todo pull request.

O resultado em `dist/` é um site estático, sem servidor. Este repositório não traz publicação.

## Onde fica cada coisa

- `src/model/`: medidas, regras de encaixe, catálogo, preços e lojas. Tudo em centímetros. A lista de peças fica em `src/model/pieces.ts`; `src/model/catalog.ts` consulta e redimensiona.
- `src/scene/`: ambiente 3D em Three.js, com móveis, materiais, câmera e gestos. Os modelos 3D estão em `src/scene/furniture/`; as texturas, em `src/scene/textures/`.
- `src/ui/`: painéis e telas em Preact.
- `src/app/`: estado do projeto (`store.ts`), projetos salvos, resumo e trena de realidade aumentada.
- `src/pdf/`: folha de montagem, pedido de orçamento e fichas em PDF.
- `tests/`: testes das regras.

## Folha de montagem

O botão "Folha de montagem", no resumo, gera um PDF em A4 com a planta em escala, a distância de cada peça até as quatro paredes, a lista de compras, as paredes vistas de frente e a ficha de cada móvel planejado, para cada alternativa com móveis. A planta e as tabelas ficam em `src/pdf/`, com os cálculos em `src/model/assembly.ts`. As vistas ficam em `src/pdf/elevation.ts`, com os cálculos em `src/model/elevation.ts`.

A folha abre com uma capa: a imagem 3D da primeira alternativa com móveis, o que o projeto pede a cada profissional (compra e montagem, instalação elétrica, marcenaria) com a página de cada parte, as medidas do cômodo e linhas para anotar à mão. A capa é desenhada por último, quando já se sabe onde ficou cada parte, e vai para a frente do arquivo.

Uma parede só ganha página se tiver porta, janela, ponto da instalação ou alguma peça de costas para ela. As alturas do teto, da porta e da janela são informadas em Espaço. Enquanto a pessoa não mexe nelas, valem as de `HEIGHTS`, em `src/model/rules.ts`, e o PDF avisa que são de referência.

A folha é gerada no navegador e não tem custo nem trava.

## Pedido de orçamento ao marceneiro

Quando a alternativa aberta tem móvel planejado, o Resumo mostra "Pedir orçamento". A pessoa escreve nome, contato, bairro, prazo e observações, tudo opcional e guardado só no navegador. Sai um PDF (`src/pdf/quote.ts`) com uma carta na frente (quem pede, o que pede, o cômodo e um espaço para o marceneiro responder valor, prazo e validade), a planta, as paredes que recebem os planejados e a ficha de cada um. A estimativa de preço do Croqui só vai se a pessoa marcar.

No celular, o PDF e a mensagem vão juntos pelo compartilhar do sistema, e a pessoa escolhe o WhatsApp ou o e-mail. No computador o PDF é baixado, e a tela oferece abrir o WhatsApp ou um e-mail com a mensagem pronta, para anexar o arquivo. O Croqui não envia nada.

## Medir o cômodo pelo celular

Em Espaço, "Medir passo a passo, com a trena" abre uma sequência para fazer de pé, no cômodo: a parede da frente, a da direita, o teto, a porta e a janela. Cada passo destaca no desenho o que medir. A pessoa fica de costas para a porta, que vai para a parede da frente do modelo. Porta e janela são medidas da quina à esquerda de quem olha a parede, a mesma regra da tabela de pontos da folha. A conta está em `src/model/measure.ts`.

Onde o navegador tem realidade aumentada (WebXR `immersive-ar` com `hit-test`, hoje o Chrome no Android), cada campo ganha um botão de câmera: a pessoa toca nas duas pontas e a distância vai para o campo (`src/app/ar-ruler.ts`). No iPhone o botão não aparece. Essa trena ainda não foi testada num aparelho.

## Meus projetos

Cada pessoa pode ter mais de um projeto. O aberto é salvo como sempre; os outros ficam guardados em `src/app/library.ts`, neste navegador. Começar um projeto novo ou abrir um guardado guarda o aberto, a não ser que ele seja só o exemplo ou o cômodo vazio.

Cabem até 20 (`MAX_PROJECTS`, em `src/app/library.ts`): o aberto conta como um.

## Móvel planejado

As peças `planejado` e `planejado-aereo` são montadas em módulos: portas, gavetas, aberto ou vão livre. Os módulos ficam em `item.plan`, e a soma das larguras é a largura do móvel. Todo o cálculo está em `src/model/planned.ts`, em milímetros: ele alimenta o 3D, as colisões, a estimativa e a ficha do marceneiro (`src/pdf/planned.ts`).

A ficha do marceneiro sai na folha de montagem e no pedido de orçamento. Os valores em `RATE` e `UNIT` são um palpite inicial e precisam ser conferidos com marceneiros.

## Medidas dos móveis

Cada peça aceita medida própria: selecione o móvel e toque nas medidas. Os limites ficam em `range`, no catálogo. Uma medida alterada tem preço próprio na lista e começa com o preço da peça original.

## Peças de parede

Quadros e ar-condicionado têm `wall` no catálogo: a altura sugerida da base até o chão. Elas ficam presas a uma parede, e arrastar muda o lugar e a altura. O Croqui avisa quando uma delas fica em cima da janela, no vão da porta ou bate em um móvel alto. Em 3D, somem quando a parede delas está recolhida e reaparecem ao girar a vista.

## Modelos prontos

"Começar projeto novo" abre a escolha entre o cômodo em branco e os modelos de `src/model/templates.ts`. Cada modelo diz o cômodo e a lista de peças em ordem; o Croqui põe uma por uma com a mesma sugestão de lugar de quando a pessoa adiciona um móvel. Os testes conferem que nenhum modelo nasce com conflito.

## Tomadas, interruptores, rede e luz

A categoria Elétrica traz tomada, interruptor, ponto de rede e ponto de luz no teto. Eles têm `point` no catálogo: não entram na lista de compras nem no total e não esbarram nos móveis, só uns nos outros. Cada um ganha um código próprio (T1, I1, R1, L1), contado a partir da parede do fundo, que aparece na planta, nas vistas das paredes e na tabela "Pontos da instalação" da folha.

Na parede, a posição vai do canto esquerdo de quem olha a parede de frente até o centro da caixa, e a altura, do chão até o centro, como o eletricista marca. O ponto de luz fica rente ao teto informado em Espaço.

Depois que a pessoa marca o primeiro ponto, o Croqui avisa quando uma mesa fica sem tomada a até 120 cm, quando o ar-condicionado não tem tomada alta por perto e quando uma tomada fica atrás de armário ou estante. Os limites ficam em `REACH`, em `src/model/rules.ts`.

## Cadastrar produtos das lojas

Os produtos e links ficam em `src/model/stores.ts`, com um exemplo no topo do arquivo. A primeira oferta de cada peça define o preço da estimativa. Sem oferta cadastrada, o botão abre uma busca por medida na Amazon, sem código de afiliado nenhum: troque o endereço em `SEARCH`, ou ponha `null` para esconder a busca.

Depois de editar, rode `npm test`: os testes acusam link, preço, data ou medida inválidos. Os preços não se atualizam sozinhos.

Os preços do catálogo em `src/model/pieces.ts` são ilustrativos.

## Contribuir

Antes de abrir um pull request, rode `npm test` e `npm run build`. Regras e geometria ficam em `src/model/`, sem tela nem 3D, com teste em `tests/`. Medidas do modelo em centímetros. Os textos da tela ficam em `src/i18n/` (português, inglês e espanhol), curtos e sem jargão. A pessoa troca o idioma na tela inicial e no menu do projeto.

## Licença

[GNU AGPL, versão 3 ou mais nova](LICENSE). Você pode usar, estudar e mudar o código. A condição é que quem publicar uma versão modificada, mesmo só como site que outras pessoas usam, também ofereça o código-fonte dela, sob a mesma licença (seção 13 da AGPL).

O nome e o desenho da marca "Croqui." não vêm junto com a licença do código.
