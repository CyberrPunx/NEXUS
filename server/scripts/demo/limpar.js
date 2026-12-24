// Apaga TUDO que pertence às contas de demonstração (e-mail terminado em @demo.nexus) e só isso.
// Serve para repetir o cenário do zero e para "desligar" a demonstração.
//
// A ordem importa: o banco usa "NO ACTION" em várias chaves estrangeiras, então quem aponta para um
// usuário (notificações, curtidas, comentários...) precisa sumir ANTES do usuário.
// Já postagem, aviso, curtida e seguidores apagam suas ligações em cascata.
//
// Imagens: as fotos de perfil, as imagens de postagens e as de avisos DESSAS contas também são apagadas do
// disco (uploads/avatars, uploads/posts, uploads/avisos), depois que o banco foi limpo com sucesso. Só são
// apagados os arquivos que essas linhas apontam: imagens de outras pessoas nunca são tocadas.
import { deleteNotificationsByIds } from '../../src/utils/notifications.js';
import { apagarArquivos } from './imagens.js';
import { DOMINIO_EMAIL } from './pessoas.js';

const CHUNK = 1000; // lotes pequenos: o banco tem limite de valores por consulta

function chunks(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Devolve { usuarios, imagens } com a quantidade de contas removidas e de arquivos de imagem apagados. */
export async function clearDemoData(db) {
  const users = await db.usuario.findMany({
    where: { email: { endsWith: DOMINIO_EMAIL } },
    select: { idUSUARIO: true, imagem: true },
  });
  const ids = users.map((u) => u.idUSUARIO);
  if (ids.length === 0) return { usuarios: 0, imagens: 0 };

  // Caminhos das imagens, anotados ANTES de apagar as linhas (depois não haveria como saber quais são).
  const [posts, notices] = await Promise.all([
    db.postagem.findMany({ where: { USUARIO_idUSUARIO: { in: ids } }, select: { imagem: true } }),
    db.aviso.findMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } }, select: { imagem: true } }),
  ]);
  const arquivos = {
    avatars: users.map((u) => u.imagem).filter(Boolean),
    postagens: posts.map((p) => p.imagem).filter(Boolean),
    avisos: notices.map((a) => a.imagem).filter(Boolean),
  };

  await db.$transaction(
    async (tx) => {
      // 1) Notificações em que a pessoa recebe ou é o autor da ação (apaga as ligações e depois a notificação).
      const notifications = await tx.notificacao.findMany({
        where: { OR: [{ USUARIO_idUSUARIO_NOTIFICADO: { in: ids } }, { USUARIO_idUSUARIO_ATOR: { in: ids } }] },
        select: { idNOTIFICACAO: true },
      });
      for (const part of chunks(notifications.map((n) => n.idNOTIFICACAO), CHUNK)) {
        await deleteNotificationsByIds(tx, part);
      }

      // 2) O que as contas fizeram (inclusive em postagens de outras pessoas).
      await tx.comentario.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
      await tx.curtida.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
      await tx.salva_postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });

      // 3) Postagens das contas (comentários, curtidas, salvos e moderação delas saem em cascata).
      await tx.postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });

      // 4) Moderação feita por administradores ou sofrida por alunos.
      await tx.modera_postagem.deleteMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } } });
      await tx.moderar_usuario.deleteMany({
        where: { OR: [{ ADM_USUARIO_idUSUARIO: { in: ids } }, { ALUNO_USUARIO_idUSUARIO: { in: ids } }] },
      });

      // 5) Avisos (as notificações deles já saíram no passo 1; ligações saem em cascata).
      await tx.aviso.deleteMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } } });

      // 6) Regras da comunidade criadas pelas contas e os aceites delas.
      const rules = await tx.regra_comunidade.findMany({
        where: { ADM_USUARIO_idUSUARIO: { in: ids } },
        select: { idREGRA_COMUNIDADE: true },
      });
      const ruleIds = rules.map((r) => r.idREGRA_COMUNIDADE);
      await tx.aceita_regra.deleteMany({
        where: { OR: [{ ALUNO_USUARIO_idUSUARIO: { in: ids } }, { REGRA_COMUNIDADE_idREGRA_COMUNIDADE: { in: ruleIds } }] },
      });
      await tx.regra_comunidade.deleteMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } } });

      // 7) Seguidores (a configuração de notificação por perfil sai em cascata).
      await tx.usuario_seguindo.deleteMany({
        where: { OR: [{ USUARIO_id_seguidor: { in: ids } }, { USUARIO_id_seguido: { in: ids } }] },
      });

      // 8) Contato e links.
      const contacts = await tx.contato.findMany({ where: { USUARIO_idUSUARIO: { in: ids } }, select: { idCONTATO: true } });
      const contactIds = contacts.map((c) => c.idCONTATO);
      await tx.link.deleteMany({ where: { CONTATO_idCONTATO: { in: contactIds } } });
      await tx.contato.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });

      // 9) Por fim, as contas.
      await tx.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
      await tx.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
      await tx.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
    },
    { timeout: 300000, maxWait: 20000 },
  );

  // O banco já foi limpo: agora os arquivos (se algum não existir mais, tudo bem).
  await apagarArquivos(arquivos);

  return { usuarios: ids.length, imagens: arquivos.avatars.length + arquivos.postagens.length + arquivos.avisos.length };
}
