import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import PostFeed from '../../components/PostFeed/PostFeed.jsx';
import './Saved.css';

/**
 * Salvos: as postagens que a pessoa salvou, no mesmo formato e com as mesmas ações da Página Inicial
 * (curtir, comentar, compartilhar, abrir a postagem, menu ⋯). Remover dos salvos (pelo marcador ou pelo
 * menu) tira a postagem da lista na hora. Mais nova primeiro; postagem suspensa ou excluída não aparece.
 */
export default function Saved() {
  return (
    <>
      <div className="sticky-bar saved__bar">
        <h1 className="saved__title">Salvos</h1>
      </div>

      <PostFeed
        aba="salvos"
        empty={
          <EmptyState title="Você ainda não salvou nenhuma postagem">
            Toque no marcador de uma postagem para guardá-la aqui e voltar a ela quando quiser.
          </EmptyState>
        }
      />
    </>
  );
}
