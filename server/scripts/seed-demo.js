// Popula o banco com um cenário de DEMONSTRAÇÃO: administradores, alunos (com fotos), perfis, seguidores,
// postagens (algumas com imagem), curtidas, comentários, itens salvos, avisos (alguns com imagem),
// regras da comunidade (passadas e atual), notificações e moderação.
//
// Rode com:
//   node scripts/seed-demo.js                 (só mostra o que faria; não grava nada)
//   node scripts/seed-demo.js --confirmar     (apaga a demonstração anterior e cria tudo de novo)
//   node scripts/seed-demo.js --limpar --confirmar   (só apaga os dados de demonstração)
//
// Segurança:
//  - só cria, altera e apaga contas com e-mail terminado em @demo.nexus (as que ele mesmo cria) e o que elas
//    fizeram; contas de outras pessoas (por exemplo, a sua) nunca são tocadas;
//  - sem --confirmar nada é gravado;
//  - antes de gravar, confere se as imagens existem e se os nomes de usuário estão livres.
//
// O cenário é REPRODUTÍVEL (mesma semente = mesmos dados) e as datas são calculadas a partir de HOJE,
// então tudo parece recente: rode de novo perto da apresentação para "rejuvenescer" os dados.
import argon2 from 'argon2';
import { env } from '../src/config/env.js';
import { prisma } from '../src/lib/prisma.js';
import { cpfFingerprint } from '../src/utils/cpfFingerprint.js';
import { NOTIFICATION_TYPES as T, contextOf } from '../src/utils/notifications.js';
import {
  AVISOS,
  COMENTARIOS_DEV,
  COMENTARIOS_GERAIS,
  JUSTIFICATIVAS,
  POSTAGENS,
  REGRAS_COMUNIDADE,
  RESPOSTAS_AUTOR,
} from './demo/conteudo.js';
import { formatCpf, makeCpf } from './demo/cpf.js';
import { conferirImagens, desfazerImagensGravadas, gravarImagem } from './demo/imagens.js';
import { clearDemoData } from './demo/limpar.js';
import { ADMINS, ALUNOS, DOMINIO_EMAIL } from './demo/pessoas.js';
import { createRng } from './demo/rng.js';

// Semente padrão: o cenário é sempre o mesmo. Para ver outro, use --semente=NUMERO.
const SEMENTE_PADRAO = 20261206;
const SENHA_DEMO = 'Nexus@2026'; // senha de TODAS as contas de demonstração

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const BATCH = 500;

const args = new Set(process.argv.slice(2));
const seedArg = process.argv.slice(2).find((a) => a.startsWith('--semente='));
const SEMENTE = seedArg ? Number(seedArg.split('=')[1]) : SEMENTE_PADRAO;

function databaseName() {
  return decodeURIComponent(new URL(env.databaseUrl).pathname.slice(1));
}

function chunks(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function createMany(model, rows) {
  for (const part of chunks(rows, BATCH)) await model.createMany({ data: part });
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const chars = (text) => [...text].length;

function assertLength(text, max, what) {
  if (text !== null && text !== undefined && chars(text) > max) {
    throw new Error(`Texto grande demais para o banco (${what}, máximo ${max}): "${text.slice(0, 40)}..."`);
  }
}

/** Todas as imagens que o cenário vai usar (para conferir antes de gravar qualquer coisa). */
function imagensDoCenario() {
  return [
    ...[...ADMINS, ...ALUNOS].filter((p) => p.foto).map((p) => ({ tipo: 'avatar', relativo: p.foto })),
    ...POSTAGENS.filter((p) => p.img).map((p) => ({ tipo: 'postagem', relativo: p.img })),
    ...AVISOS.filter((a) => a.img).map((a) => ({ tipo: 'aviso', relativo: a.img })),
  ];
}

/** Antes de gravar: os nomes de usuário do cenário já existem em contas de OUTRAS pessoas? */
async function conferirNomesDeUsuario() {
  const nomes = [...ADMINS, ...ALUNOS].map((p) => p.username);
  const emUso = await prisma.usuario.findMany({
    where: { username: { in: nomes }, NOT: { email: { endsWith: DOMINIO_EMAIL } } },
    select: { username: true },
  });
  if (emUso.length > 0) {
    throw new Error(
      `Estes nomes de usuário já pertencem a contas que não são de demonstração: ${emUso.map((u) => '@' + u.username).join(', ')}. ` +
        'Renomeie essas contas ou troque os nomes em scripts/demo/pessoas.js.',
    );
  }
}

async function buildScenario() {
  const rng = createRng(SEMENTE);
  const NOW = Date.now();
  const when = (ms) => new Date(Math.floor(ms / 1000) * 1000); // o banco guarda só segundos
  const ago = (ms) => NOW - ms;
  const log = (text) => console.log(text);

  // ------------------------------------------------------------------ 1) contas
  log('1/9 Criando contas (administradores e alunos, com fotos)...');
  const people = [
    ...ADMINS.map((p) => ({ ...p, tipo: 'ADM' })),
    ...ALUNOS.map((p) => ({ ...p, tipo: 'ALUNO' })),
  ];
  for (const p of people) p.cpf = makeCpf(rng); // antes do async, para ser reprodutível
  const senhaHash = await argon2.hash(SENHA_DEMO); // uma vez só: o mesmo hash serve para todas as contas
  for (const part of chunks(people, 6)) {
    await Promise.all(part.map(async (p) => { p.cpfHash = await argon2.hash(p.cpf); }));
  }

  // O sistema só aceita UM administrador principal. Se o banco já tem um (o seu, criado com admin:create),
  // os administradores de demonstração são todos COMUNS e o seu continua como principal.
  const principalExistente = await prisma.adm.findFirst({ where: { nivel: 'PRINCIPAL' }, select: { USUARIO_idUSUARIO: true } });

  const users = [];
  for (const p of people) {
    assertLength(p.sobreMim, 2000, 'sobre mim');
    assertLength(p.formacao, 1000, 'formação');
    const imagem = p.foto ? await gravarImagem('avatar', p.foto) : null;
    const ehPrincipal = p.username === 'coord.helena' && !principalExistente;
    const row = await prisma.usuario.create({
      data: {
        nome: p.nome,
        sobrenome: p.sobrenome,
        cpf: p.cpfHash,
        cpf_hmac: cpfFingerprint(p.cpf),
        username: p.username,
        data_nascimento: new Date(`${p.nascimento}T00:00:00.000Z`),
        email: `${p.username}${DOMINIO_EMAIL}`,
        senha: senhaHash,
        imagem,
        sobre_mim: p.sobreMim ?? null,
        formacao: p.formacao ?? null,
        tipo_usuario: p.tipo,
        status_conta: p.conta ?? 'ATIVA',
        ...(p.tipo === 'ADM'
          ? { adm: { create: { nivel: ehPrincipal ? 'PRINCIPAL' : 'COMUM' } } }
          : { aluno: { create: { status: p.status ?? 'ATIVO' } } }),
      },
      select: { idUSUARIO: true },
    });
    users.push({
      ...p,
      id: row.idUSUARIO,
      email: `${p.username}${DOMINIO_EMAIL}`,
      suspenso: p.status === 'SUSPENSO',
      desativado: p.conta === 'DESATIVADA',
      principal: ehPrincipal,
    });
  }
  const byUsername = (username) => users.find((u) => u.username === username);
  const helena = byUsername('coord.helena');
  const marcos = byUsername('prof.marcos');
  const ana = byUsername('secretaria.ana');
  const patricia = byUsername('prof.patricia');
  const wesley = byUsername('wesley.freitas');
  const gustavo = byUsername('gustavo.pereira');
  const matheus = byUsername('matheus.oliveira');
  const henrique = byUsername('henrique.dias');
  const admins = users.filter((u) => u.tipo === 'ADM');
  const alunos = users.filter((u) => u.tipo === 'ALUNO');

  // Quem estava impedido de agir em cada momento (suspensão, desativação). Depois que a conta é suspensa ou
  // desativada, a pessoa não curte, não comenta, não posta e não segue ninguém; antes, agia normalmente.
  const BLOQUEIOS = {
    'wesley.freitas': [[ago(12 * DAY), Infinity]], // suspenso há 12 dias
    'gustavo.pereira': [[ago(4 * DAY), Infinity]], // suspenso há 4 dias
    'matheus.oliveira': [[ago(27 * DAY), ago(21 * DAY)]], // suspenso por 6 dias e reativado
    'henrique.dias': [[ago(33 * DAY), ago(28 * DAY)]], // suspenso por 5 dias e reativado
    'nicolas.rocha': [[ago(20 * DAY), Infinity]], // desativou a conta há 20 dias
    'debora.siqueira': [[ago(9 * DAY), Infinity]], // desativou a conta há 9 dias
    'prof.ricardo': [[ago(15 * DAY), Infinity]], // administrador desativado há 15 dias
  };
  const podeAgir = (user, ts) => !(BLOQUEIOS[user.username] ?? []).some(([de, ate]) => ts >= de && ts <= ate);
  // "Ativo": consegue entrar e aparece para os outros (não está suspenso nem desativado).
  const ativo = (u) => !u.suspenso && !u.desativado;
  const ativos = users.filter(ativo); // administradores e alunos em dia: podem ser seguidos e receber notificações

  // ------------------------------------------------------------------ 2) contato e links
  log('2/9 Criando contatos e links dos perfis...');
  for (const u of users) {
    const c = u.contato ?? {};
    if (!c.email && !c.telefone && !(c.links?.length > 0)) continue;
    const contato = await prisma.contato.create({
      data: { email: c.email ?? null, telefone: c.telefone ?? null, USUARIO_idUSUARIO: u.id },
      select: { idCONTATO: true },
    });
    if (c.links?.length > 0) {
      await prisma.link.createMany({
        data: c.links.map((l) => ({ titulo_url: l.titulo, url: l.url, CONTATO_idCONTATO: contato.idCONTATO })),
      });
    }
  }

  // ------------------------------------------------------------------ 3) regras da comunidade
  // São 4 regras PASSADAS (histórico) e, se o banco ainda não tiver uma regra mais recente, a regra ATUAL.
  // Se o banco já tem uma regra atual (a sua, publicada por você), ela continua sendo a atual: as 4 de
  // demonstração entram como passadas e os alunos de demonstração aceitam a sua, para ninguém ficar pendente.
  log('3/9 Publicando as regras da comunidade (passadas e atual) e os aceites...');
  const regrasExistentes = await prisma.regra_comunidade.findMany({ select: { idREGRA_COMUNIDADE: true, data: true } });
  const maisRecenteExistente = Math.max(0, ...regrasExistentes.map((r) => r.data.getTime()));
  const passadas = REGRAS_COMUNIDADE.slice(0, -1);
  const atualDemo = REGRAS_COMUNIDADE[REGRAS_COMUNIDADE.length - 1];
  const criarAtual = maisRecenteExistente < ago(passadas[passadas.length - 1].dias * DAY);
  const regrasDoSeed = criarAtual ? REGRAS_COMUNIDADE : passadas;

  const regras = [];
  for (const r of regrasDoSeed) {
    const autor = byUsername(r.por);
    const row = await prisma.regra_comunidade.create({
      data: { texto_regra: r.texto, data: when(ago(r.dias * DAY)), ADM_USUARIO_idUSUARIO: autor.id },
      select: { idREGRA_COMUNIDADE: true },
    });
    regras.push({ ...r, id: row.idREGRA_COMUNIDADE, ts: ago(r.dias * DAY), atual: r === atualDemo });
  }
  const aceites = [];
  regras.forEach((regra, i) => {
    const proxima = regras[i + 1];
    for (const aluno of alunos) {
      let ts;
      if (regra.atual) ts = ago(rng.int(55 * DAY, 69 * DAY)); // a atual foi aceita pela turma nos primeiros dias
      else {
        const folga = (proxima ? proxima.ts - regra.ts - 1 * DAY : 20 * DAY) - 1;
        ts = regra.ts + rng.int(1 * DAY, Math.max(1 * DAY, Math.min(20 * DAY, folga)));
      }
      aceites.push({ REGRA_COMUNIDADE_idREGRA_COMUNIDADE: regra.id, ALUNO_USUARIO_idUSUARIO: aluno.id, data: when(ts) });
    }
  });
  // Regras que já estavam no banco (suas): os alunos de demonstração também as aceitam.
  for (const existente of regrasExistentes) {
    const base = existente.data.getTime();
    for (const aluno of alunos) {
      const ts = Math.max(base, Math.min(base + rng.int(1 * HOUR, 3 * DAY), NOW - 30 * 1000));
      aceites.push({ REGRA_COMUNIDADE_idREGRA_COMUNIDADE: existente.idREGRA_COMUNIDADE, ALUNO_USUARIO_idUSUARIO: aluno.id, data: when(ts) });
    }
  }
  await createMany(prisma.aceita_regra, aceites);

  // As notificações são montadas aqui e gravadas no fim, em ordem de data (as telas ordenam pelo id).
  const events = [];
  const notify = (quando, tipo, notificado, ator, mensagem, link) =>
    events.push({ quando, tipo, notificado, ator, mensagem, link, ordem: events.length });

  // ------------------------------------------------------------------ 4) seguidores
  log('4/9 Montando a rede de seguidores...');
  const pares = new Map(); // "seguidor>seguido" -> { seguidor, seguido, quando }
  const addPar = (seguidor, seguido, quando) => {
    const key = `${seguidor.id}>${seguido.id}`;
    if (seguidor === seguido || pares.has(key)) return;
    let ts = quando;
    if (!podeAgir(seguidor, ts)) ts += 7 * DAY; // não segue durante a suspensão
    if (!podeAgir(seguidor, ts)) return;
    pares.set(key, { seguidor, seguido, quando: ts });
  };

  for (const seguidor of ativos) {
    const alvos = ativos.filter((u) => u !== seguidor);
    const k = seguidor.tipo === 'ADM' ? rng.int(5, 10) : rng.int(3, 12);
    // peso = popularidade ao quadrado: poucos perfis concentram muitos seguidores, como numa rede real
    for (const alvo of rng.weightedSample(alvos, alvos.map((u) => u.pop ** 2), k)) {
      addPar(seguidor, alvo, ago(rng.int(3 * DAY, 60 * DAY)));
    }
  }
  for (const par of [...pares.values()]) {
    if (rng.chance(0.25)) addPar(par.seguido, par.seguidor, Math.min(ago(30 * MIN), par.quando + rng.int(1, 5) * DAY));
  }
  for (const alvo of ativos) {
    // ninguém fica sem seguidor
    if ([...pares.values()].some((p) => p.seguido === alvo)) continue;
    const seguidor = rng.pick(ativos.filter((u) => u !== alvo));
    addPar(seguidor, alvo, ago(rng.int(3 * DAY, 40 * DAY)));
  }

  const listaPares = [...pares.values()];
  for (const par of listaPares) {
    const r = rng.next();
    par.notificacao = r < 0.08 ? 'DESATIVADO' : r < 0.2 ? 'LIGADO' : null; // sem linha = ligado
  }
  await createMany(
    prisma.usuario_seguindo,
    listaPares.map((p) => ({ USUARIO_id_seguidor: p.seguidor.id, USUARIO_id_seguido: p.seguido.id, data: when(p.quando) })),
  );
  await createMany(
    prisma.usuario_notificacao,
    listaPares
      .filter((p) => p.notificacao)
      .map((p) => ({
        USUARIO_SEGUINDO_USUARIO_id_seguidor: p.seguidor.id,
        USUARIO_SEGUINDO_USUARIO_id_seguido: p.seguido.id,
        notificacao: p.notificacao,
      })),
  );
  for (const p of listaPares) {
    notify(p.quando, T.seguidor, p.seguido.id, p.seguidor.id, 'começou a seguir você', {
      tabela: 'notificacao_seguidor',
      dados: { USUARIO_SEGUINDO_USUARIO_id_seguidor: p.seguidor.id, USUARIO_SEGUINDO_USUARIO_id_seguido: p.seguido.id },
    });
  }

  // ------------------------------------------------------------------ 5) postagens
  log('5/9 Publicando postagens (com imagens e moderação)...');
  const comuns = POSTAGENS.filter((p) => !p.primeira && !p.img && !p.mod);
  const instantesComuns = comuns
    .map(() => {
      const r = rng.next();
      if (r < 0.14) return ago(rng.int(4 * MIN, 12 * HOUR)); // muito recentes
      if (r < 0.4) return ago(rng.int(12 * HOUR, 3 * DAY));
      return ago(rng.int(3 * DAY, 46 * DAY));
    });

  const posts = [];
  const primeira = POSTAGENS.find((p) => p.primeira);
  if (primeira) posts.push({ ...primeira, ts: ago(47 * DAY + rng.int(0, 6 * HOUR)), autor: helena });
  rng.shuffle(comuns).forEach((texto, i) => posts.push({ ...texto, ts: instantesComuns[i] }));

  // Postagens com imagem: espalhadas no tempo (duas ou três aparecem logo na primeira tela do feed).
  const JANELAS_IMAGEM = [[0.4, 1.5], [1.5, 3], [3, 6], [6, 10], [10, 16], [16, 26]]; // em dias
  POSTAGENS.filter((p) => p.img).forEach((texto, i) => {
    const [de, ate] = JANELAS_IMAGEM[i % JANELAS_IMAGEM.length];
    posts.push({ ...texto, ts: ago(rng.int(Math.round(de * DAY), Math.round(ate * DAY))) });
  });
  // Postagens que passaram pela moderação: entre 8 e 32 dias atrás (há tempo para suspender e reativar).
  for (const texto of POSTAGENS.filter((p) => p.mod)) posts.push({ ...texto, ts: ago(rng.int(8 * DAY, 32 * DAY)) });

  posts.sort((a, b) => a.ts - b.ts); // ids crescentes = ordem cronológica
  const alunosEmDia = alunos.filter(ativo);
  const admsAtivos = admins.filter((a) => !a.desativado);
  for (const post of posts) {
    assertLength(post.t ?? null, 200, 'título da postagem');
    assertLength(post.c, 800, 'conteúdo da postagem');
    if (post.autor) continue; // a de boas-vindas já tem autora
    if (post.por === 'adm') {
      post.autor = rng.weightedSample(admsAtivos, admsAtivos.map((a) => a.pop), 1)[0];
    } else if (post.img || post.mod) {
      // imagem e moderação ficam com alunos em dia (para a postagem poder ser vista e conferida)
      do {
        post.autor = rng.weightedSample(alunosEmDia, alunosEmDia.map((a) => Math.sqrt(a.pop)), 1)[0];
      } while (!podeAgir(post.autor, post.ts));
    } else {
      do {
        post.autor = rng.weightedSample(alunos, alunos.map((a) => Math.sqrt(a.pop)), 1)[0];
      } while (!podeAgir(post.autor, post.ts));
    }
    post.status = post.mod && !post.mod.reativar ? 'SUSPENSA' : 'DISPONIVEL';
    post.moderacao = [];
  }
  const primeiraPost = posts.find((p) => p.primeira);
  primeiraPost.status = 'DISPONIVEL';
  primeiraPost.moderacao = [];

  // Quem foi suspenso ou desativou a conta precisa ter postagens antigas (aparecem para o administrador).
  const precisamDePostagens = [[wesley, 2], [gustavo, 2], [byUsername('nicolas.rocha'), 1], [byUsername('debora.siqueira'), 1]];
  const especiais = new Set(precisamDePostagens.map(([aluno]) => aluno)); // uma postagem não passa de um para outro
  for (const [aluno, minimo] of precisamDePostagens) {
    while (posts.filter((p) => p.autor === aluno).length < minimo) {
      const candidata = posts.find(
        (p) => !p.primeira && p.por !== 'adm' && !p.img && !p.mod && !especiais.has(p.autor) && podeAgir(aluno, p.ts),
      );
      if (!candidata) throw new Error(`Não foi possível dar postagens antigas a @${aluno.username}.`);
      candidata.autor = aluno;
    }
  }

  // Moderação das postagens: quem suspendeu e quem reativou (sempre depois de a postagem existir).
  const moderadoresSuspender = [marcos, helena, patricia];
  const moderadoresReativar = [helena, patricia, marcos];
  let indiceMod = 0;
  for (const post of posts.filter((p) => p.mod)) {
    post.moderacao.push({
      acao: 'SUSPENDER',
      quando: post.ts + rng.int(4 * HOUR, 30 * HOUR),
      adm: moderadoresSuspender[indiceMod % moderadoresSuspender.length],
      texto: post.mod.suspender,
    });
    if (post.mod.reativar) {
      post.moderacao.push({
        acao: 'REATIVAR',
        quando: post.moderacao[0].quando + rng.int(1 * DAY, 3 * DAY),
        adm: moderadoresReativar[indiceMod % moderadoresReativar.length],
        texto: post.mod.reativar,
      });
    }
    indiceMod++;
  }

  for (const post of posts) {
    const imagem = post.img ? await gravarImagem('postagem', post.img) : null;
    const row = await prisma.postagem.create({
      data: {
        titulo: post.t ?? null,
        conteudo: post.c,
        imagem,
        data_criacao: when(post.ts),
        status: post.status,
        USUARIO_idUSUARIO: post.autor.id,
      },
      select: { idPOSTAGEM: true },
    });
    post.id = row.idPOSTAGEM;
  }

  // "Fulano publicou uma nova postagem" para quem já seguia o autor (e não silenciou o perfil).
  for (const post of posts) {
    if (post.status !== 'DISPONIVEL') continue;
    for (const par of listaPares) {
      if (par.seguido !== post.autor || par.quando > post.ts || par.notificacao === 'DESATIVADO') continue;
      notify(post.ts, T.postagemSeguido, par.seguidor.id, post.autor.id, contextOf({ titulo: post.t, conteudo: post.c }, 'Postagem com imagem'), {
        tabela: 'notificacao_postagem',
        dados: { POSTAGEM_idPOSTAGEM: post.id },
      });
    }
  }

  // ------------------------------------------------------------------ 6) curtidas
  log('6/9 Registrando curtidas...');
  const curtidas = [];
  for (const post of posts) {
    const pool = users.filter((u) => u !== post.autor);
    const quantidade = clamp(Math.round(rng.exp(2 + post.autor.pop * 2)), 0, Math.min(26, pool.length));
    for (const quem of rng.shuffle(pool).slice(0, quantidade)) {
      let ts = Math.min(post.ts + MIN + rng.exp(4 * HOUR), NOW - 30 * 1000);
      if (ts < post.ts) ts = post.ts;
      if (!podeAgir(quem, ts)) continue;
      curtidas.push({ post, quem, ts });
    }
  }
  await createMany(
    prisma.curtida,
    curtidas.map((c) => ({ USUARIO_idUSUARIO: c.quem.id, POSTAGEM_idPOSTAGEM: c.post.id, data: when(c.ts) })),
  );
  for (const c of curtidas) {
    if (c.post.status !== 'DISPONIVEL' || !ativo(c.post.autor)) continue; // suspensa/sem acesso: sem notificação
    notify(c.ts, T.curtida, c.post.autor.id, c.quem.id, contextOf({ titulo: c.post.t, conteudo: c.post.c }, 'Postagem com imagem'), {
      tabela: 'notificacao_curtida',
      dados: { CURTIDA_USUARIO_idUSUARIO: c.quem.id, CURTIDA_POSTAGEM_idPOSTAGEM: c.post.id },
    });
  }

  // ------------------------------------------------------------------ 7) comentários
  log('7/9 Escrevendo comentários...');
  const comentarios = [];
  for (const post of posts) {
    const quantidade = clamp(Math.round(rng.exp(1.2 + post.autor.pop * 1.2)), 0, 12);
    const usaTecnologia = post.tema === 'dev';
    const textosPost = rng.shuffle(usaTecnologia ? COMENTARIOS_DEV : COMENTARIOS_GERAIS);
    const respostas = rng.shuffle(RESPOSTAS_AUTOR);
    const quemComenta = users.filter((u) => u !== post.autor);
    let t = post.ts;
    for (let i = 0; i < quantidade; i++) {
      t = Math.min(t + MIN + rng.exp(2 * HOUR), NOW - MIN);
      if (t < post.ts) t = post.ts;
      const autorResponde = i > 0 && rng.chance(0.15);
      const quem = autorResponde ? post.autor : rng.pick(quemComenta);
      if (!podeAgir(quem, t)) continue;
      const texto = autorResponde ? respostas.pop() ?? 'Obrigado(a)!' : textosPost.pop();
      assertLength(texto, 300, 'comentário');
      comentarios.push({ post, quem, ts: t, texto });
    }
  }
  comentarios.sort((a, b) => a.ts - b.ts); // ids crescentes = ordem cronológica
  for (const c of comentarios) {
    const row = await prisma.comentario.create({
      data: { comentario: c.texto, data: when(c.ts), USUARIO_idUSUARIO: c.quem.id, POSTAGEM_idPOSTAGEM: c.post.id },
      select: { idCOMENTARIO: true },
    });
    if (c.quem !== c.post.autor && c.post.status === 'DISPONIVEL' && ativo(c.post.autor)) {
      notify(c.ts, T.comentario, c.post.autor.id, c.quem.id, contextOf({ titulo: c.post.t, conteudo: c.post.c }, 'Postagem com imagem'), {
        tabela: 'notificacao_comentario',
        dados: { COMENTARIO_idCOMENTARIO: row.idCOMENTARIO },
      });
    }
  }

  // ------------------------------------------------------------------ 8) itens salvos e avisos
  log('8/9 Salvando postagens e publicando avisos (com imagens)...');
  // Só postagens que aparecem para todo mundo (disponíveis e de quem está em dia) viram "salvas".
  const salvaveis = posts.filter((p) => p.status === 'DISPONIVEL' && ativo(p.autor));
  const salvos = [];
  for (const quem of ativos) {
    const quantidade = quem.username === 'alice.moreira' ? 8 : rng.int(0, 8);
    for (const post of rng.shuffle(salvaveis.filter((p) => p.autor !== quem)).slice(0, quantidade)) {
      salvos.push({ USUARIO_idUSUARIO: quem.id, POSTAGEM_idPOSTAGEM: post.id });
    }
  }
  await createMany(prisma.salva_postagem, salvos);

  const avisos = [];
  for (const aviso of AVISOS) {
    assertLength(aviso.t, 250, 'título do aviso');
    assertLength(aviso.c, 2000, 'texto do aviso');
    const ts = ago(aviso.dias * DAY + rng.int(0, 8 * HOUR));
    const autor = byUsername(aviso.por);
    const imagem = aviso.img ? await gravarImagem('aviso', aviso.img) : null;
    const row = await prisma.aviso.create({
      data: { titulo: aviso.t, conteudo: aviso.c, imagem, data_criacao: when(ts), status: 'DISPONIVEL', ADM_USUARIO_idUSUARIO: autor.id },
      select: { idAVISO: true },
    });
    avisos.push({ ...aviso, id: row.idAVISO, ts, autor });
  }
  avisos.sort((a, b) => a.ts - b.ts);
  for (const aviso of avisos) {
    for (const destino of ativos.filter((u) => u !== aviso.autor)) {
      notify(aviso.ts, T.aviso, destino.id, aviso.autor.id, contextOf({ titulo: aviso.t, conteudo: aviso.c }, 'Aviso com imagem'), {
        tabela: 'notificacao_aviso',
        dados: { AVISO_idAVISO: aviso.id },
      });
    }
  }

  // ------------------------------------------------------------------ 9) moderação e notificações
  log('9/9 Registrando moderação e gravando notificações...');
  const moderacaoUsuarios = [
    // reativados: foram suspensos e voltaram
    { acao: 'SUSPENDER', quando: ago(33 * DAY), adm: patricia, aluno: henrique, texto: JUSTIFICATIVAS.alunoSuspensoLinks },
    { acao: 'REATIVAR', quando: ago(28 * DAY), adm: marcos, aluno: henrique, texto: JUSTIFICATIVAS.alunoReativadoLinks },
    { acao: 'SUSPENDER', quando: ago(27 * DAY), adm: marcos, aluno: matheus, texto: JUSTIFICATIVAS.alunoSuspensoAntigo },
    { acao: 'REATIVAR', quando: ago(21 * DAY), adm: helena, aluno: matheus, texto: JUSTIFICATIVAS.alunoReativado },
    // suspensos agora
    { acao: 'SUSPENDER', quando: ago(12 * DAY), adm: helena, aluno: wesley, texto: JUSTIFICATIVAS.alunoSuspenso },
    { acao: 'SUSPENDER', quando: ago(4 * DAY), adm: marcos, aluno: gustavo, texto: JUSTIFICATIVAS.alunoSuspensoRecente },
  ];
  for (const m of moderacaoUsuarios) {
    await prisma.moderar_usuario.create({
      data: { justificativa: m.texto, data: when(m.quando), acao: m.acao, ADM_USUARIO_idUSUARIO: m.adm.id, ALUNO_USUARIO_idUSUARIO: m.aluno.id },
    });
  }
  const moderacaoPostagens = posts
    .flatMap((p) => p.moderacao.map((m) => ({ ...m, post: p })))
    .sort((a, b) => a.quando - b.quando);
  for (const m of moderacaoPostagens) {
    await prisma.modera_postagem.create({
      data: { data: when(m.quando), acao: m.acao, justificativa: m.texto, ADM_USUARIO_idUSUARIO: m.adm.id, POSTAGEM_idPOSTAGEM: m.post.id },
    });
  }

  events.sort((a, b) => a.quando - b.quando || a.ordem - b.ordem);
  const ligacoes = {}; // tabela -> linhas
  let feitas = 0;
  for (const e of events) {
    const row = await prisma.notificacao.create({
      data: {
        tipo: e.tipo,
        data: when(e.quando),
        mensagem: Array.from(e.mensagem).slice(0, 250).join(''),
        USUARIO_idUSUARIO_NOTIFICADO: e.notificado,
        USUARIO_idUSUARIO_ATOR: e.ator,
      },
      select: { idNOTIFICACAO: true },
    });
    (ligacoes[e.link.tabela] ??= []).push({ NOTIFICACAO_idNOTIFICACAO: row.idNOTIFICACAO, ...e.link.dados });
    feitas++;
    if (feitas % 500 === 0) log(`    ${feitas}/${events.length} notificações...`);
  }
  for (const [tabela, linhas] of Object.entries(ligacoes)) await createMany(prisma[tabela], linhas);

  const comImagem = (lista) => lista.filter((x) => x.img || x.foto).length;
  return {
    users,
    principalExistente: Boolean(principalExistente),
    regraAtualMantida: !criarAtual,
    totais: {
      administradores: admins.length,
      'administradores desativados': admins.filter((a) => a.desativado).length,
      alunos: alunos.length,
      'alunos suspensos': alunos.filter((a) => a.suspenso).length,
      'alunos reativados (já suspensos antes)': alunos.filter((a) => a.reativado).length,
      'alunos com conta desativada': alunos.filter((a) => a.desativado).length,
      'contas com foto': comImagem(users),
      'contas sem foto': users.length - comImagem(users),
      seguidores: listaPares.length,
      postagens: posts.length,
      'postagens com imagem': comImagem(posts),
      'postagens suspensas': posts.filter((p) => p.status === 'SUSPENSA').length,
      'postagens reativadas': posts.filter((p) => p.mod?.reativar).length,
      curtidas: curtidas.length,
      comentarios: comentarios.length,
      salvos: salvos.length,
      avisos: avisos.length,
      'avisos com imagem': comImagem(avisos),
      'regras da comunidade (passadas)': passadas.length,
      'regra da comunidade (atual) criada pelo seed': criarAtual ? 1 : 0,
      notificacoes: events.length,
    },
  };
}

function printAccounts(users, principalExistente, regraAtualMantida) {
  const show = [
    'coord.helena',
    'prof.marcos',
    'secretaria.ana',
    'prof.patricia',
    'prof.ricardo',
    'alice.moreira',
    'bruno.carvalho',
    'camila.nogueira',
    'matheus.oliveira',
    'wesley.freitas',
    'nicolas.rocha',
  ];
  console.log('\nContas para a demonstração (a senha é a mesma para todas):');
  console.log(`  Senha: ${SENHA_DEMO}\n`);
  console.log('  Perfil                      E-mail                              CPF (para "Recuperar senha")');
  for (const username of show) {
    const u = users.find((x) => x.username === username);
    let papel = u.tipo === 'ADM' ? (u.principal ? 'Administradora principal' : 'Administrador') : 'Aluno';
    if (u.desativado) papel = u.tipo === 'ADM' ? 'Administrador desativado' : 'Aluno desativado';
    else if (u.suspenso) papel = 'Aluno suspenso';
    else if (u.reativado) papel = 'Aluno reativado';
    console.log(`  ${papel.padEnd(27)} ${u.email.padEnd(35)} ${formatCpf(u.cpf)}`);
  }
  console.log('\n  Todas as demais contas seguem o padrão <usuario>' + DOMINIO_EMAIL + ' (ex.: gabriela.monteiro' + DOMINIO_EMAIL + ').');
  console.log('  Aluno suspenso e administrador desativado não conseguem entrar (servem para mostrar a moderação);');
  console.log('  o aluno com conta desativada pode reativar a conta pela tela de login.');
  if (principalExistente) {
    console.log('\n  Observação: o banco já tinha um administrador principal (o seu). Os administradores de');
    console.log('  demonstração foram criados como COMUNS e o seu continua sendo o principal.');
  } else {
    console.log('\n  Observação: como o banco não tinha administrador principal, coord.helena foi criada como PRINCIPAL.');
  }
  if (regraAtualMantida) {
    console.log('  A regra da comunidade atual do banco (a sua) foi mantida; as 4 regras de demonstração entraram como passadas.');
  }
}

async function main() {
  if (!Number.isInteger(SEMENTE)) {
    console.error('Use --semente=NUMERO (inteiro). Exemplo: --semente=7');
    process.exitCode = 1;
    return;
  }
  console.log(`Banco de dados alvo: ${databaseName()}`);

  const total = await prisma.usuario.count();
  const demo = await prisma.usuario.count({ where: { email: { endsWith: DOMINIO_EMAIL } } });
  console.log(`Contas no banco: ${total} (${demo} de demonstração, ${total - demo} de outras pessoas).`);
  console.log(`Só as contas ${DOMINIO_EMAIL} são criadas, alteradas e apagadas por este script.`);

  if (!args.has('--confirmar')) {
    console.log('\nNada foi alterado. Para continuar, rode de novo com --confirmar:');
    console.log(args.has('--limpar') ? '  node scripts/seed-demo.js --limpar --confirmar' : '  node scripts/seed-demo.js --confirmar');
    return;
  }

  if (!args.has('--limpar')) {
    // Tudo conferido ANTES de apagar ou gravar qualquer coisa.
    await conferirImagens(imagensDoCenario());
    await conferirNomesDeUsuario();
  }
  if (demo > 0) {
    console.log(`\nApagando a demonstração anterior (${demo} contas, tudo o que elas fizeram e as imagens delas)...`);
    const apagado = await clearDemoData(prisma);
    console.log(`  ${apagado.usuarios} contas e ${apagado.imagens} arquivos de imagem removidos.`);
  }
  if (args.has('--limpar')) {
    console.log('Dados de demonstração removidos.');
    // A coordenadora de demonstração pode ter sido a administradora principal: sem ela o sistema fica sem principal.
    if ((await prisma.adm.count({ where: { nivel: 'PRINCIPAL' } })) === 0) {
      console.log('\nAtenção: o banco ficou sem administrador principal. Para criar o seu, rode na pasta server:');
      console.log('  npm run admin:create');
    }
    return;
  }

  const started = Date.now();
  try {
    const { users, totais, principalExistente, regraAtualMantida } = await buildScenario();
    console.log(`\nCenário criado em ${Math.round((Date.now() - started) / 1000)} s:`);
    for (const [nome, valor] of Object.entries(totais)) console.log(`  ${String(valor).padStart(5)}  ${nome}`);
    printAccounts(users, principalExistente, regraAtualMantida);
  } catch (err) {
    console.error('\nFalhou no meio do caminho. Desfazendo o que já foi criado...');
    try {
      await clearDemoData(prisma);
      await desfazerImagensGravadas();
      console.error('Nada ficou pela metade.');
    } catch (cleanupErr) {
      console.error('Não consegui desfazer tudo sozinho. Rode: node scripts/seed-demo.js --limpar --confirmar');
      console.error(cleanupErr.message);
    }
    throw err;
  }
}

try {
  await main();
} catch (err) {
  console.error('\nNão foi possível popular o banco:', err.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
