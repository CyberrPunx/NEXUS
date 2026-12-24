// Textos do cenário de demonstração (todos inventados).
//
// Postagens: { t: título (opcional), c: conteúdo, tema, por, img, mod }
//   tema: 'vida' (vida acadêmica em geral), 'dev' (curso de Análise e Desenvolvimento de Sistemas e suas
//         disciplinas), 'adm' (recados da coordenação)
//   por : 'adm' = escrita por administrador; sem `por` = escrita por aluno
//   primeira: true = a postagem mais antiga do cenário (a de boas-vindas)
//   img : imagem da postagem (caminho dentro de scripts/demo/imagens). São exatamente 6 postagens com imagem.
//   mod : postagem que passou pela moderação: { suspender: justificativa, reativar?: justificativa }
//         sem `reativar` = continua SUSPENSA; com `reativar` = foi suspensa e depois reativada.
//         São 5 suspensas e 3 reativadas.
// Limites do banco: título até 200 e conteúdo até 800 caracteres (o script confere antes de gravar).

export const POSTAGENS = [
  // ---------- vida acadêmica ----------
  { tema: 'vida', c: 'Alguém mais sente que a semana de provas passa mais rápido que o intervalo? ☕' },
  { tema: 'vida', t: 'Dica que salvou meu semestre', c: 'Parei de estudar por horas seguidas e passei a estudar 40 minutos com 10 de pausa. Parece pouco, mas rendeu muito mais. Quem já testou algo parecido?' },
  { tema: 'vida', c: 'Primeira semana no curso e já aprendi três coisas: o laboratório é gelado, o Wi-Fi é sensível e a turma é incrível.' },
  { tema: 'vida', c: 'Alguém tem resumo de Lógica de Programação para compartilhar? Fiquei com dúvida em laços de repetição aninhados.' },
  { tema: 'vida', t: 'Grupo de estudos', c: 'Sexta-feira, depois da aula, vamos revisar a matéria da prova. Pode trazer dúvida, caderno e lanche. Todo mundo é bem-vindo.' },
  { tema: 'vida', c: 'Conciliar trabalho e estudo é difícil, mas hoje entreguei a atividade no prazo e me sinto vitorioso(a). Pequenas vitórias contam!' },
  { tema: 'vida', c: 'Alguém sabe se a biblioteca vai abrir mais cedo na semana de provas?' },
  { tema: 'vida', t: 'Apresentação de seminário', c: 'Apresentei meu seminário hoje. Dica para quem vai apresentar: ensaie em voz alta pelo menos duas vezes. Minhas mãos suavam, mas deu tudo certo.' },
  { tema: 'vida', c: 'Aquele momento em que você percebe que o trabalho em grupo era para ontem. Alguém mais?' },
  { tema: 'vida', c: 'Descobri que estudar com música instrumental ajuda muito a manter o foco. Se tiverem playlists, me mandem!' },
  { tema: 'vida', t: 'Como vocês organizam as tarefas?', c: 'Eu uso um quadro simples com três colunas: fazer, fazendo e feito. Quando vejo a coluna "feito" crescer, a motivação vem junto. E vocês, usam o quê?' },
  { tema: 'vida', c: 'Hoje o professor liberou a turma mais cedo e a gente aproveitou para ir juntos ao mercado da esquina. Nada como um intervalo bem-aproveitado.' },
  { tema: 'vida', c: 'Preciso de ajuda para montar um cronograma de estudos. Trabalho o dia todo e só tenho a noite livre. Alguém com a mesma rotina?' },
  { tema: 'vida', t: 'Feedback é presente', c: 'Recebi um feedback duro, mas justo, sobre meu trabalho. Doeu na hora, mas já estou usando para melhorar. Agradeço a quem me deu.' },
  { tema: 'vida', c: 'Quem mais está nervoso(a) com a apresentação do projeto integrado? Vamos nos apoiar!' },
  { tema: 'vida', c: 'Troquei o celular por um relógio de pulso nas horas de estudo. Menos distração, mais foco. Recomendo.' },
  { tema: 'vida', c: 'Alguém aí quer formar dupla para o próximo trabalho? Prefiro quem gosta de começar cedo e não deixar para a última noite.' },
  { tema: 'vida', t: 'Ansiedade em época de prova', c: 'Se você também fica ansioso(a) antes das provas, saiba que não está sozinho(a). Respirar fundo, dormir bem e conversar com colegas me ajuda bastante.' },
  { tema: 'vida', c: 'O café da cantina hoje estava especialmente forte. Funcionou: consegui terminar a lista de exercícios inteira.' },
  { tema: 'vida', c: 'Compartilhando meus resumos da semana. Escrevo à mão porque assim eu memorizo melhor. Se alguém quiser, posso digitalizar.' },
  { tema: 'vida', t: 'Obrigado, turma!', c: 'Queria agradecer a quem me ajudou na última semana com a lista de exercícios. Aprender junto é bem mais leve.' },
  { tema: 'vida', c: 'Alguém sabe como funciona a emissão de declaração de matrícula? Perguntei na secretaria, mas queria saber a experiência de vocês.' },
  { tema: 'vida', c: 'Ontem fiquei até tarde estudando e hoje quase dormi na aula. Lição aprendida: sono também faz parte do estudo.' },
  { tema: 'vida', c: 'Quem puder, comente aí qual foi a matéria mais difícil até agora. Estou curioso(a) para saber se é a mesma que a minha.' },
  { tema: 'vida', t: 'Minha rotina de estudos', c: 'Acordo mais cedo, estudo 1 hora antes de ir ao trabalho e revisito o conteúdo à noite por 20 minutos. Funciona melhor do que maratona no fim de semana.' },
  { tema: 'vida', c: 'Passei na prova que mais me preocupava. Obrigado a quem fez dupla de estudos comigo. 🎉' },
  { tema: 'vida', c: 'Sugestão: criar um mural de livros e materiais emprestados entre a turma. Tenho alguns que não uso mais.' },
  { tema: 'vida', c: 'A aula de hoje foi tão boa que eu nem olhei o relógio. Isso é raro e vale registrar.' },
  { tema: 'vida', t: 'Dúvida sobre estágio', c: 'Quando vocês começaram a procurar estágio? Estou no meio do curso e fico na dúvida se já é hora de enviar currículo.' },
  { tema: 'vida', c: 'Vendo os colegas apresentando projetos, percebo o quanto a turma evoluiu desde o primeiro semestre. Orgulho de todo mundo.' },
  { tema: 'vida', c: 'Alguém sabe de eventos de tecnologia gratuitos na região? Quero ampliar meus contatos.' },
  { tema: 'vida', t: 'Aprendizado vem do erro', c: 'Hoje errei feio uma questão que eu achava que sabia. Anotei no caderno de erros. Vou revisar toda vez antes da prova.' },
  { tema: 'vida', c: 'Final de semestre chegando: respira, organiza o que falta e pede ajuda cedo. Dá tempo.' },

  // ---------- curso de Análise e Desenvolvimento de Sistemas ----------
  { tema: 'dev', t: 'Meu primeiro commit útil', c: 'Hoje fiz um commit que realmente corrigia um bug do projeto da equipe. Demorou duas horas para achar um ponto e vírgula... ou melhor, um ponto no lugar errado.' },
  { tema: 'dev', c: 'Alguém tem uma boa explicação sobre a diferença entre INNER JOIN e LEFT JOIN? Sempre me confundo nos exercícios.' },
  { tema: 'dev', t: 'React: estado ou props?', c: 'Estou criando um componente de formulário e fiquei na dúvida: guardo o valor do campo no estado do próprio campo ou no componente pai? Como vocês costumam organizar?' },
  { tema: 'dev', c: 'Dica rápida: antes de perguntar "por que não funciona?", leia a mensagem de erro com calma e procure a primeira linha que cita o seu arquivo. Resolve metade dos casos.' },
  { tema: 'dev', t: 'API REST: o que aprendi hoje', c: 'Hoje entendi que um endpoint bem nomeado vale mais que dez comentários. /alunos/12/notas conta a história sozinho. Já /pegaDados me deixou perdido(a).' },
  { tema: 'dev', c: 'Terminei o CRUD do meu projeto de biblioteca. Agora falta a parte que ninguém gosta: validar todos os campos no servidor.' },
  { tema: 'dev', t: 'Git: salvou meu projeto', c: 'Quase apaguei uma semana de trabalho sem querer. O Git me salvou com um simples git restore. Se você ainda não usa controle de versão, comece hoje.' },
  { tema: 'dev', c: 'Alguém já usou índices no banco de dados para acelerar consultas? Minha consulta de relatório leva vários segundos e quero entender como melhorar.' },
  { tema: 'dev', t: 'Segurança de senhas', c: 'Aprendi que senha nunca deve ser guardada em texto puro, e sim como hash com sal. Fiquei surpreso(a) com como uma ideia simples protege tanta gente.' },
  { tema: 'dev', c: 'Comecei a escrever testes para as funções do meu projeto. A sensação de ver tudo verde no terminal é viciante. ✅' },
  { tema: 'dev', c: 'Qual editor de código vocês usam? Estou na dúvida entre mudar ou continuar com o que já uso.' },
  { tema: 'dev', t: 'Modelagem de banco', c: 'Antes de criar as tabelas, desenhei o diagrama entidade-relacionamento no papel. Descobri duas tabelas desnecessárias e uma relação muito mal pensada. Valeu cada minuto.' },
  { tema: 'dev', c: 'Passei a tarde tentando entender por que meu CSS não aplicava. Era um erro de digitação no nome da classe. Alguém mais já passou por isso?' },
  { tema: 'dev', t: 'JavaScript: assíncrono sem medo', c: 'Async e await deixaram minhas chamadas à API muito mais legíveis. Antes eu tinha uma pirâmide de funções aninhadas; agora parece uma receita passo a passo.' },
  { tema: 'dev', c: 'Alguém conhece boas fontes para estudar algoritmos de ordenação? Entendi o bubble sort, mas me perco no quicksort.' },
  { tema: 'dev', c: 'Hoje descobri o poder do console do navegador para depurar. Antes eu só colocava alert em tudo. Mudou meu jeito de trabalhar.' },
  { tema: 'dev', t: 'Acessibilidade importa', c: 'Testei meu site só com o teclado e percebi que metade dos botões não recebia foco. Corrigindo agora. Acessibilidade não é detalhe, é parte do projeto.' },
  { tema: 'dev', c: 'O projeto integrado exige um relatório com diagrama de casos de uso. Alguém indica uma ferramenta gratuita para desenhar?' },
  { tema: 'dev', t: 'Deploy pela primeira vez', c: 'Publiquei minha aplicação pela primeira vez e ver o link funcionando no celular foi emocionante. Agora entendo por que dizem que "funciona na minha máquina" é piada.' },
  { tema: 'dev', c: 'Alguém aí já usou Docker? Quero entender se vale a pena aprender agora ou deixar para depois do projeto final.' },
  { tema: 'dev', c: 'Comecei a documentar o projeto enquanto programo, e não só no final. Um README bom é um favor para o seu eu do futuro.' },
  { tema: 'dev', t: 'Orientação a objetos finalmente fez sentido', c: 'Demorei, mas entendi: classe é o molde, objeto é o que sai do molde. Depois de modelar um sistema de biblioteca, tudo se encaixou.' },
  { tema: 'dev', c: 'Qual a melhor forma de nomear variáveis? Estou tentando fugir de x, y e temp, mas ainda me pego fazendo isso.' },
  { tema: 'dev', c: 'Participei da revisão de código do grupo pela primeira vez. Ver outra pessoa apontando algo que eu não enxergava foi bem humilde e muito útil.' },
  { tema: 'dev', t: 'Validar no servidor também', c: 'Descobri que validar só no formulário não basta: qualquer pessoa pode enviar dados direto para a API. Agora valido nos dois lados.' },
  { tema: 'dev', c: 'Estou migrando meu projeto de arquivos soltos para uma estrutura em camadas: rotas, controladores e serviços. Já ficou bem mais fácil de entender.' },
  { tema: 'dev', c: 'Acabei de configurar variáveis de ambiente pela primeira vez. Chave secreta no .env e nunca no repositório. Aprendizado anotado.' },
  { tema: 'dev', t: 'Responsividade na prática', c: 'Testei a página no celular, no tablet e no computador. Três tamanhos, três problemas diferentes. Agora os ajustes de layout fazem muito mais sentido.' },
  { tema: 'dev', c: 'Alguém tem dica de como estudar SQL além dos exercícios da aula? Quero praticar consultas mais complexas.' },
  { tema: 'dev', c: 'O erro "undefined is not a function" me ensinou a conferir o que cada variável realmente contém. Console.log ainda é meu melhor amigo.' },
  { tema: 'dev', t: 'Meu TCC está ganhando forma', c: 'Fechei a tela de login e o cadastro do meu projeto. Falta a parte de perfis e notificações. Aos poucos vai ficando parecido com o que desenhei no protótipo.' },
  { tema: 'dev', c: 'Troquei ideias com um colega sobre como estruturar a API do trabalho em grupo. Duas cabeças pensam melhor, principalmente quando uma delas esquece o ponto e vírgula.' },
  { tema: 'dev', c: 'Estudando Python nas horas vagas para entender automação. Já fiz um script que renomeia todos os arquivos da pasta de downloads.' },
  { tema: 'dev', t: 'Pedido de ajuda: erro de CORS', c: 'Meu front-end não consegue chamar o servidor local e o console mostra erro de CORS. Alguém já passou por isso e lembra o que resolveu?' },
  { tema: 'dev', c: 'Hoje foi o dia de apresentar o projeto integrador. Nervosismo à parte, a equipe estava preparada e a demonstração funcionou de primeira. 🚀' },

  // ---------- disciplinas: Lógica de Programação ----------
  { tema: 'dev', t: 'Fluxograma antes do código', c: 'Na aula de Lógica de Programação, desenhar o fluxograma antes de escrever o código me poupou de vários laços infinitos. Quem mais faz isso?' },
  { tema: 'dev', c: 'Hoje finalmente entendi a diferença entre while e for em Lógica de Programação. Escolher o laço certo deixa o algoritmo bem mais claro.' },

  // ---------- disciplinas: Banco de Dados ----------
  { tema: 'dev', t: 'Normalização sem medo', c: 'Estudando as formas normais em Banco de Dados: depois de separar uma tabela gigante em três, os dados ficaram sem repetição e as consultas mais simples.' },
  { tema: 'dev', c: 'Dúvida de Banco de Dados: quando vale usar uma chave estrangeira com exclusão em cascata e quando é melhor bloquear a exclusão? Estou pensando no meu projeto de biblioteca.' },

  // ---------- disciplinas: Programação de Aplicativos ----------
  { tema: 'dev', t: 'Primeiro app rodando no celular', c: 'Consegui rodar o aplicativo da disciplina de Programação de Aplicativos no meu celular. Ver a tela que desenhei funcionando na palma da mão é outra emoção.' },
  { tema: 'dev', c: 'Alguém já testou navegação entre telas em aplicativo? Estou com dúvida sobre como guardar o estado quando a pessoa volta para a tela anterior.' },
  { tema: 'dev', t: 'Aplicativo e internet instável', c: 'Aprendi em Programação de Aplicativos que app bom precisa lidar com internet ruim: mostrar carregamento, tentar de novo e avisar o erro com clareza.' },

  // ---------- disciplinas: Desenvolvimento de Sistemas ----------
  { tema: 'dev', t: 'Requisitos antes de tudo', c: 'Na disciplina de Desenvolvimento de Sistemas aprendi que metade dos problemas do projeto nasce de requisito mal entendido. Agora anoto tudo com o cliente antes de abrir o editor.' },
  { tema: 'dev', c: 'Nosso grupo adotou sprints de uma semana no projeto de Desenvolvimento de Sistemas: reunião curta na segunda e entrega parcial na sexta. Tem funcionado bem.' },

  // ---------- disciplinas: Prototipagem de Projetos ----------
  { tema: 'dev', t: 'Protótipo de papel salvou o dia', c: 'Na Prototipagem de Projetos testamos o fluxo do sistema com um protótipo de papel. Em dez minutos descobrimos um botão que ninguém achava. Barato e eficiente.' },
  { tema: 'dev', c: 'Dica para quem está começando no Figma: crie componentes reutilizáveis desde o início (botão, campo, cartão). Mudar a cor de tudo de uma vez não tem preço.' },
  { tema: 'dev', t: 'Validar protótipo com usuário', c: 'Mostrei meu protótipo para um colega que nunca tinha visto o projeto. Ele travou na tela de cadastro. Melhor descobrir isso agora do que depois da entrega.' },

  // ---------- disciplinas: Manutenção de Sistemas ----------
  { tema: 'dev', t: 'Ler o código dos outros', c: 'Na disciplina de Manutenção de Sistemas recebemos um sistema pronto, com bugs. Ler código que você não escreveu é difícil, mas ensina muito sobre nomes e organização.' },
  { tema: 'dev', c: 'Aprendi a diferença entre manutenção corretiva, adaptativa, perfectiva e preventiva. Agora olho para os chamados do trabalho de outro jeito.' },
  { tema: 'dev', t: 'Refatorar com segurança', c: 'Refatorar sem teste é como reformar a casa com os moradores dentro. Na Manutenção de Sistemas a regra do professor é: primeiro teste, depois mexe.' },

  // ---------- disciplinas: Teste de Sistemas ----------
  { tema: 'dev', t: 'Caso de teste na prática', c: 'Hoje escrevi meus primeiros casos de teste para o cadastro do projeto: entradas válidas, inválidas e vazias. Achei três erros antes mesmo de rodar a aplicação.' },
  { tema: 'dev', c: 'Em Teste de Sistemas descobri que testar não é só "ver se funciona": é tentar quebrar de propósito. Fiquei viciado em procurar o caso extremo.' },
  { tema: 'dev', t: 'Teste automatizado ou manual?', c: 'Qual a opinião de vocês: vale automatizar os testes logo no início do projeto ou só depois que as telas estabilizam? Na disciplina de Teste de Sistemas ainda estamos nos testes manuais.' },

  // ---------- postagens COM IMAGEM (6) ----------
  { tema: 'vida', img: 'postagem/estudo-ao-ar-livre.jpg', t: 'Estudo ao ar livre', c: 'Trocamos a sala pelo gramado do campus para revisar Lógica de Programação antes da prova. Notebook, caderno e muita conversa. Funcionou melhor do que eu esperava!' },
  { tema: 'dev', img: 'postagem/prototipo-sistema-estoque.jpg', t: 'Protótipo do sistema de estoque', c: 'Finalizei o protótipo de alta fidelidade do painel de estoque no Figma: visão geral, tabela de produtos e gráficos. Na Prototipagem de Projetos o professor pediu para validar com um usuário antes de programar. Opiniões são bem-vindas!' },
  { tema: 'dev', img: 'postagem/prototipo-maos-e-patas.png', t: 'Telas do aplicativo Mãos & Patas', c: 'Primeiras telas do aplicativo do nosso projeto de Programação de Aplicativos: início, login e recuperação de senha. Ainda vamos ajustar o contraste dos botões. Aceito feedback sobre a navegação!' },
  { tema: 'vida', img: 'postagem/mesa-de-estudo.jpg', t: 'Meu cantinho de estudos', c: 'Meu setup para as noites de Banco de Dados: notebook, caderno e silêncio. Anotar à mão os comandos SQL ainda é o que mais me ajuda a memorizar.' },
  { tema: 'dev', img: 'postagem/trabalho-em-grupo-1.jpg', t: 'Planejando o projeto em grupo', c: 'Reunião da equipe para planejar o projeto de Desenvolvimento de Sistemas: papel, canetas coloridas e o quadro de tarefas na mesa. Dividimos as entregas por sprint e cada pessoa escolheu sua parte do sistema.' },
  { tema: 'dev', img: 'postagem/trabalho-em-grupo-2.jpg', t: 'Desenhando telas e testes', c: 'Segunda rodada da reunião: desenhando as telas e o roteiro de testes antes de programar. Planejar no papel economizou horas de retrabalho. 🚀' },

  // ---------- postagens que passaram pela moderação ----------
  // Suspensas (5): continuam suspensas. O administrador vê a justificativa; os alunos não veem a postagem.
  { tema: 'vida', c: 'Quem corrigiu a prova de Banco de Dados não sabe explicar nada, ninguém entende o que ele fala. Perda de tempo essa aula.', mod: { suspender: 'Conteúdo com tom desrespeitoso em relação a um professor. Pedimos que a crítica seja reescrita de forma construtiva.' } },
  { tema: 'vida', c: 'Vendo apostilas e trabalhos prontos de todas as disciplinas, chamem no privado! Preço bom para a turma toda.', mod: { suspender: 'Propaganda e venda de trabalhos acadêmicos, o que contraria as regras 2 e 5 da comunidade.' } },
  { tema: 'vida', c: 'Passando o telefone da colega do grupo para quem quiser tirar dúvida: (11) 90000-0999. Ela não vai se importar.', mod: { suspender: 'Divulgação de telefone de terceiros sem autorização, o que contraria a regra 3 da comunidade.' } },
  { tema: 'dev', t: 'Resumo completo de Teste de Sistemas', c: 'Copiei o resumo inteiro do material do professor e colei aqui para todo mundo estudar. Sem indicar a fonte, para ficar mais rápido.', mod: { suspender: 'Compartilhamento de material de terceiros sem indicar a fonte, o que contraria a regra de direitos autorais.' } },
  { tema: 'dev', c: 'Essa turma de Manutenção de Sistemas é a pior que já vi, só tem gente preguiçosa e sem noção. Que vergonha.', mod: { suspender: 'Linguagem ofensiva dirigida a colegas. A moderação sugere reescrever o conteúdo de forma respeitosa.' } },
  // Reativadas (3): foram suspensas e, depois da análise, voltaram a aparecer.
  { tema: 'vida', c: 'Aviso importante: a prova de Lógica de Programação foi adiada para a próxima semana, segundo o que me disseram na secretaria.', mod: { suspender: 'Informação que poderia ser confundida com comunicado oficial da coordenação. Suspensa até a confirmação com a secretaria.', reativar: 'Revisão concluída: a informação foi confirmada com a secretaria e o conteúdo está de acordo com as regras. Postagem reativada.' } },
  { tema: 'dev', c: 'Alguém sabe como foram definidos os critérios de nota do protótipo na Prototipagem de Projetos? Fiquei com dúvida sobre a pontuação.', mod: { suspender: 'Postagem sinalizada por possível crítica a um professor. Suspensa para análise do contexto.', reativar: 'Revisão concluída: trata-se de uma dúvida legítima sobre avaliação e está de acordo com as regras. Postagem reativada.' } },
  { tema: 'dev', c: 'Quem tiver a lista de exercícios resolvida de Teste de Sistemas pode compartilhar? Estou com dificuldade nos casos de teste.', mod: { suspender: 'Possível pedido de resposta pronta de atividade avaliativa. Suspensa para análise.', reativar: 'Após a análise, constatou-se que a lista era apenas de estudo, sem valor de nota. Postagem reativada.' } },

  // ---------- recados da coordenação / professores ----------
  { tema: 'adm', por: 'adm', primeira: true, t: 'Boas-vindas ao Nexus', c: 'Este é o espaço da nossa comunidade. Use para compartilhar dúvidas, conquistas e materiais, sempre com respeito. As regras da comunidade estão disponíveis no seu primeiro acesso.' },
  { tema: 'adm', por: 'adm', t: 'Plantão de dúvidas', c: 'Esta semana teremos plantão de dúvidas de Banco de Dados na quinta-feira, no laboratório 2. Levem as consultas que não funcionaram: é a melhor forma de aprender.' },
  { tema: 'adm', por: 'adm', c: 'Parabéns a todos os grupos que apresentaram os projetos integradores. Há muita qualidade e criatividade na turma. Continuem assim!' },
  { tema: 'adm', por: 'adm', t: 'Dica de estudo da semana', c: 'Escreva um README para cada projeto que você fizer, mesmo os pequenos. Explicar o que você construiu é uma das melhores formas de fixar o conteúdo.' },
  { tema: 'adm', por: 'adm', c: 'Lembrete: o prazo para solicitar documentos e declarações vai até o fim da próxima semana. Em caso de dúvida, procurem a secretaria.' },
  { tema: 'adm', por: 'adm', t: 'Sobre trabalhos em grupo', c: 'Combinem desde o início quem faz o quê, usem controle de versão e registrem as decisões. Reunião rápida e frequente funciona melhor que uma maratona na véspera da entrega.' },
  { tema: 'adm', por: 'adm', c: 'Obrigada a todos que responderam à pesquisa de satisfação. As sugestões estão sendo analisadas e voltaremos com respostas em breve.' },
  { tema: 'adm', por: 'adm', t: 'Disciplinas do semestre', c: 'Lembrete: as disciplinas deste semestre são Lógica de Programação, Banco de Dados, Programação de Aplicativos, Desenvolvimento de Sistemas, Prototipagem de Projetos, Manutenção de Sistemas e Teste de Sistemas. Procurem os professores nos horários de atendimento.' },
  { tema: 'adm', por: 'adm', c: 'Parabéns às equipes que apresentaram seus protótipos na aula de Prototipagem de Projetos. A qualidade das telas e a preocupação com a pessoa que vai usar o sistema foram os destaques.' },
  { tema: 'adm', por: 'adm', t: 'Mercado de trabalho', c: 'Conversei com ex-alunos que hoje atuam como desenvolvedores. O recado em comum: portfólio, curiosidade e comunicação clara fazem mais diferença do que decorar sintaxe.' },
];

// ---------- comentários ----------
// Comentários curtos para qualquer assunto.
export const COMENTARIOS_GERAIS = [
  'Concordo totalmente!',
  'Muito bom, obrigado por compartilhar.',
  'Isso me ajudou bastante, valeu!',
  'Também passei por isso, pode contar comigo.',
  'Boa, vou pensar sobre isso.',
  'Que bom ler isso por aqui! 👏',
  'Faz sentido, nunca tinha pensado por esse lado.',
  'Quero participar também!',
  'Salvei esta postagem para ler com calma.',
  'Exatamente o que eu precisava ler hoje.',
  'Ótima ideia, a turma toda poderia fazer isso.',
  'Que legal! Conta mais depois.',
  'Passei pela mesma situação semana passada.',
  'Obrigado(a) por lembrar disso.',
  'Isso é muito mais comum do que parece.',
  'Boa sorte! Você consegue.',
  'Me identifiquei demais com esse relato.',
  'Obrigado(a) por lembrar de postar isso.',
  'Vou compartilhar com o pessoal do meu grupo.',
  'Que orgulho da nossa turma!',
  'Adorei a sugestão.',
  'Alguém mais pode complementar? Fiquei curioso(a).',
  'Boa! Estava procurando algo assim.',
  'Se precisar de ajuda, é só chamar.',
  'Isso merece mais destaque.',
  'Bom demais ver a turma se ajudando.',
  'Anotado! Obrigado por compartilhar.',
  'Também estou nessa luta, vamos juntos.',
  'Verdade, faz toda a diferença no dia a dia.',
  'Que post gostoso de ler.',
  'Concordo, e acrescento: descansar também faz parte.',
  'Já tentei e funcionou muito bem para mim.',
  'Pode me chamar para o grupo de estudos!',
  'Muito inspirador, obrigado.',
  'Vou aplicar na próxima semana.',
  'Boa lembrança, quase esqueci.',
  'Isso mudou meu jeito de estudar.',
  'Compartilho do mesmo sentimento.',
  'Excelente, parabéns pela iniciativa!',
  'Boa explicação, ficou bem claro.',
];

// Comentários para postagens de tecnologia. Servem para QUALQUER postagem da área
// (por isso não citam um erro, uma ferramenta ou um conceito específico).
export const COMENTARIOS_DEV = [
  'Também usei essa abordagem no meu projeto e funcionou bem.',
  'Isso me lembra um problema parecido que tive em um trabalho da faculdade.',
  'Vale olhar a documentação oficial, geralmente tem um exemplo bem parecido.',
  'Programar é isso: às vezes o detalhe menor dá mais trabalho.',
  'Boa! Depois posta o resultado final para a gente ver.',
  'Aprendi isso há pouco tempo e mudou minha forma de programar.',
  'Esse tipo de dica não aparece nas aulas e faz muita falta.',
  'Concordo, pequenos cuidados no começo poupam muito tempo depois.',
  'Eu comecei do mesmo jeito. Com o tempo você pega o ritmo.',
  'Fiz algo parecido no trabalho em grupo e a revisão de código ajudou demais.',
  'Boa organização! Isso facilita muito a manutenção.',
  'Eu documentaria isso no README para o resto da equipe.',
  'Se quiser, a gente pode fazer um pair programming nesse ponto.',
  'Muito bom ver o projeto evoluindo.',
  'Para mim ajudou desenhar o fluxo no papel antes de codar.',
  'Boa pergunta! Vou acompanhar as respostas, também quero aprender.',
  'Muito bom! Continue assim, está evoluindo rápido.',
  'Concordo, boas práticas desde o início evitam dor de cabeça depois.',
  'Que legal! Quais ferramentas você usou nesse projeto?',
  'Obrigado por compartilhar o que você aprendeu, ajuda quem está começando.',
  'Parabéns pelo avanço! Dá para ver a evolução do projeto.',
  'Essa dúvida é ótima, também fiquei com ela na aula.',
  'Na dúvida, pergunte ao professor no plantão. Eles gostam de ajudar.',
  'Fiz um resumo desse assunto, posso compartilhar com você.',
  'Posso te ajudar com isso depois da aula, se quiser.',
  'Conta depois como ficou a solução, tenho curiosidade.',
  'Ferramentas de depuração ajudam muito nessas horas.',
  'Esse assunto caiu na minha prova, ainda bem que revisei.',
  'Boa! Vou testar aqui no meu projeto também.',
  'Dá para aprender muito só lendo o código dos colegas.',
  'Errar faz parte do processo. O importante é registrar o que aprendeu.',
  'Excelente ponto, vale compartilhar com o resto da turma.',
];

// Respostas do próprio autor aos comentários.
export const RESPOSTAS_AUTOR = [
  'Obrigado(a) pelo comentário!',
  'Valeu pela força!',
  'Boa ideia, vou testar.',
  'Fico feliz que ajudou!',
  'Com certeza, vamos combinar.',
  'Obrigado(a), me ajudou bastante.',
  'Depois conto como ficou.',
  'Vou anotar isso, valeu.',
];

// ---------- avisos (mural) ----------
// 14 avisos, do mais antigo para o mais novo. `dias` = há quantos dias foi publicado; `por` = @usuário de quem publicou.
// Os 6 avisos com `img` usam cartazes que já trazem data, horário e local; por isso o texto manda conferir o
// cartaz em vez de repetir (ou contradizer) essas informações.
export const AVISOS = [
  {
    dias: 62, por: 'secretaria.ana',
    t: 'Calendário de provas do bimestre',
    c: 'O calendário de provas do bimestre já está disponível na secretaria e no mural do corredor principal.\n\nLembramos que a prova de segunda chamada exige requerimento prévio, com justificativa. Em caso de dúvida, procurem a secretaria acadêmica.',
  },
  {
    dias: 55, por: 'secretaria.ana', img: 'avisos/horario-biblioteca.jpg',
    t: 'Horário de funcionamento da biblioteca',
    c: 'A biblioteca funciona de segunda a sexta, das 8h às 21h, e aos sábados, das 9h às 17h. Aos domingos permanece fechada.\n\nO acesso a computadores, ao acervo completo e às salas de estudo é feito pela recepção. Em feriados, consulte a equipe ou o site da instituição.',
  },
  {
    dias: 49, por: 'coord.helena',
    t: 'Semana de Tecnologia: inscrições abertas',
    c: 'Estão abertas as inscrições para a Semana de Tecnologia do curso. Teremos palestras, oficinas práticas e apresentação de projetos dos alunos.\n\nA participação conta como atividade complementar. Vagas limitadas para as oficinas.',
  },
  {
    dias: 43, por: 'coord.helena', img: 'avisos/congresso-cientifico.jpg',
    t: 'Congresso Científico: inscrições abertas',
    c: 'Estão abertas as inscrições para o Congresso Científico da instituição. No cartaz você encontra o tema central, a data, o horário, o local e os palestrantes confirmados.\n\nA participação conta como atividade complementar. Para garantir sua vaga, use o link ou o QR Code do cartaz.',
  },
  {
    dias: 38, por: 'secretaria.ana',
    t: 'Novo horário de atendimento da secretaria',
    c: 'A secretaria acadêmica passa a atender em horário ampliado nos três períodos. Documentos e declarações podem ser solicitados presencialmente ou pelo e-mail institucional.',
  },
  {
    dias: 33, por: 'secretaria.ana', img: 'avisos/bolsas-estudantis.jpg',
    t: 'Inscrições abertas para bolsas estudantis',
    c: 'Estão abertas as inscrições para as bolsas estudantis. Confira no cartaz o prazo e as informações complementares.\n\nDocumentos exigidos: comprovante de matrícula, histórico escolar atualizado, comprovante de renda familiar e carta de motivação. A inscrição é 100% online.',
  },
  {
    dias: 28, por: 'prof.marcos',
    t: 'Atualização dos laboratórios de informática',
    c: 'Haverá manutenção programada nos laboratórios de informática, com atualização de sistemas e programas. Durante esse período, os computadores poderão ficar indisponíveis em alguns horários.\n\nSalvem seus trabalhos em um serviço de nuvem ou em um pen drive e evitem deixar arquivos importantes apenas nas máquinas.',
  },
  {
    dias: 23, por: 'prof.marcos', img: 'avisos/manutencao-bloco-b.jpg',
    t: 'Manutenção na área de convivência do Bloco B',
    c: 'Haverá manutenção na área de convivência e nos corredores do Bloco B. Respeitem a sinalização, evitem transitar perto dos equipamentos e utilizem as rotas alternativas indicadas no cartaz.\n\nAgradecemos a compreensão de toda a comunidade acadêmica.',
  },
  {
    dias: 18, por: 'prof.patricia',
    t: 'Entrega dos projetos integradores',
    c: 'Os grupos devem entregar o relatório e o código-fonte do projeto integrador pelo ambiente virtual até a data combinada em sala. Não esqueçam do README com as instruções para executar o sistema.\n\nA apresentação será feita no laboratório, com 15 minutos por grupo.',
  },
  {
    dias: 14, por: 'coord.helena', img: 'avisos/festival-cultural.jpg',
    t: 'Festival Cultural Universitário',
    c: 'Vem aí o Festival Cultural Universitário, com workshops de arte e dança, apresentações musicais, mostra de teatro e cinema e feira de livros e artesanato. A entrada é franca e aberta ao público.\n\nData, horário e local estão no cartaz.',
  },
  {
    dias: 10, por: 'prof.marcos',
    t: 'Palestra: carreira em desenvolvimento de software',
    c: 'Convidamos todas as turmas para a palestra sobre carreira em desenvolvimento de software, com profissionais da área. Será um bom momento para tirar dúvidas sobre estágio, portfólio e mercado de trabalho.',
  },
  {
    dias: 6, por: 'coord.helena',
    t: 'Regras de convivência na comunidade Nexus',
    c: 'Lembramos que o Nexus é um espaço de aprendizado e respeito. Postagens e comentários ofensivos, discriminatórios ou fora do contexto acadêmico poderão ser suspensos pela moderação, com justificativa registrada.\n\nA versão completa das regras está disponível no primeiro acesso.',
  },
  {
    dias: 3, por: 'prof.patricia',
    t: 'Pesquisa de satisfação do curso',
    c: 'A pesquisa de satisfação do curso está aberta para todos os alunos. Leva menos de cinco minutos e é anônima. As respostas ajudam a melhorar estrutura, aulas e atendimento.',
  },
  {
    dias: 1, por: 'coord.helena', img: 'avisos/formatura.jpg',
    t: 'Cerimônia de formatura',
    c: 'Convidamos formandos, familiares e toda a comunidade acadêmica para a cerimônia de formatura, uma celebração de conquista. Data, horário e local estão no cartaz.\n\nA entrada é limitada: confirmem a presença pelo site ou pelo QR Code do cartaz.',
  },
];

// ---------- regra da comunidade ----------
// 5 versões: 4 regras PASSADAS (já substituídas) e a regra ATUAL (a última, a que vale hoje). Cada versão nova
// foi publicada por um administrador e aceita pelos alunos. `dias` = há quantos dias foi publicada.
const ITENS_REGRA = [
  '1. Respeito em primeiro lugar. Ofensas, discriminação, assédio e ameaças não são tolerados.',
  '2. Use o Nexus para fins acadêmicos e de convivência da comunidade: dúvidas, conquistas, materiais e avisos.',
  '3. Não publique dados pessoais de outras pessoas sem autorização (telefone, endereço, documentos).',
  '4. Não divulgue conteúdo ilegal, violento ou sexualmente explícito.',
  '5. Evite spam, propagandas e correntes.',
  '6. Respeite os direitos autorais: indique a fonte do material que compartilhar.',
];
const ITEM_MODERACAO_ATUAL =
  '7. Postagens e comentários que violarem estas regras podem ser suspensos pela moderação, com justificativa registrada. Reincidências podem levar à suspensão da conta.';
const ITEM_MODERACAO_ANTIGO = '7. Postagens e comentários que violarem estas regras podem ser suspensos pela moderação.';

const monta = (itens, fecho) => ['REGRAS DA COMUNIDADE NEXUS', '', ...itens, '', fecho].join('\n');
const FECHO = 'Ao aceitar, você declara que leu e concorda com estas regras.';

export const REGRAS_COMUNIDADE = [
  { dias: 330, por: 'prof.ricardo', texto: monta(ITENS_REGRA.slice(0, 3), 'Ao usar o Nexus, você concorda com estas regras.') },
  { dias: 240, por: 'coord.helena', texto: monta(ITENS_REGRA.slice(0, 4), 'Ao usar o Nexus, você concorda com estas regras.') },
  { dias: 170, por: 'prof.marcos', texto: monta(ITENS_REGRA.slice(0, 5), FECHO) },
  { dias: 110, por: 'coord.helena', texto: monta([...ITENS_REGRA, ITEM_MODERACAO_ANTIGO], FECHO) },
  { dias: 70, por: 'coord.helena', texto: monta([...ITENS_REGRA, ITEM_MODERACAO_ATUAL], FECHO) }, // a ATUAL
];

// ---------- moderação ----------
// (as justificativas das postagens ficam em cada postagem de POSTAGENS, no campo `mod`)
export const JUSTIFICATIVAS = {
  alunoSuspenso:
    'Reincidência de linguagem ofensiva em comentários, mesmo após orientação da moderação. A conta ficará suspensa até a análise com a coordenação.',
  alunoSuspensoRecente:
    'Comentários com tom agressivo em postagens de colegas, mesmo após orientação da moderação. A conta ficará suspensa até a análise com a coordenação.',
  alunoSuspensoAntigo: 'Uso de conta para publicar conteúdo fora do contexto acadêmico, após advertência anterior.',
  alunoReativado: 'Reunião realizada com a coordenação e compromisso de seguir as regras da comunidade. Conta reativada.',
  alunoSuspensoLinks: 'Divulgação repetida de links externos fora do contexto acadêmico, mesmo após aviso da moderação.',
  alunoReativadoLinks: 'Conversa com a coordenação e compromisso de usar o espaço de forma acadêmica. Conta reativada.',
};
