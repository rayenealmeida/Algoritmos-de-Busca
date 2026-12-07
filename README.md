# Jogo das Buscas

Jogo educativo para estudar métodos de busca e hashing (ICC2 – Estruturas de Dados).
Em cada fase você faz o papel do algoritmo: abre as posições na ordem certa, escolhe o meio, calcula a posição do hash. Cada passo aparece no código em **C** ou **Python**, com a linha atual destacada.

Feito em HTML, CSS e JavaScript puro, sem bibliotecas e sem instalação.


## Fases

| Fase | O que você pratica |
|---|---|
| **Sequencial** | Abrir as posições em ordem, com e sem sentinela (comparações de chave × testes de fim). Bônus: mover-para-frente e transposição. |
| **Binária** | Clicar no meio (`⌊(inf + sup) / 2⌋`) e decidir se vai para a esquerda, para a direita ou se achou. Monta a tabela inf / sup / meio. |
| **Interpolação** | Calcular a posição estimada pela fórmula. Algumas rodadas usam chaves aglomeradas para mostrar quando ela piora. |
| **Hash fechado** | Inserir chaves com sondagem linear, quadrática ou hash duplo. Depois, remoção com `REMOVIDO` e busca. |
| **Encadeamento** | Escolher o bucket de cada chave (`k % B`) e contar as comparações de uma busca. |
| **Hash extensível** | Decidir se a chave entra direto, se o bucket só divide ou se o diretório dobra. A 1ª rodada usa a sequência dos slides. |
| **Quiz** | 8 perguntas sorteadas (de um banco de 20), cada uma com explicação. |
| **Corrida** | Média de comparações dos quatro métodos em 300 buscas, variando `n` e a distribuição das chaves. |

## Recursos

- Código em **C** e **Python** lado a lado, com as linhas alinhadas (o mesmo passo fica destacado nas duas linguagens).
- Registro dos passos em tabela, no formato usado na prova.
- XP, sequência de acertos e patente, salvos no navegador (`localStorage`).
- Números sorteados a cada rodada.
- Tema roxo, preto e rosa, com modo claro e escuro automáticos.
- Funciona no celular.

## Complexidades (resumo)

| Método | Médio | Pior caso | Exige |
|---|---|---|---|
| Sequencial | O(n) | O(n) | nada |
| Binária | O(log n) | O(log n) | vetor ordenado |
| Interpolação | O(log log n) | O(n) | vetor ordenado e chaves uniformes |
| Hash (encadeamento) | O(1 + α) | O(n) | boa função hash |



## Créditos

Conteúdo baseado nos slides de ICC2 (Métodos de Busca, SCC-201, prof. João Luís G. Rosa).
