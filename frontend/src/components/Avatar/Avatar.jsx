import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { imageUrl } from '../../utils/imageUrl.js';
import './Avatar.css';

/**
 * Foto de perfil redonda. Sem foto (ou se a imagem não carregar), mostra um ícone padrão de pessoa.
 * É decorativa (alt vazio): o nome da pessoa aparece em texto ao lado, ou o link que a contém tem rótulo.
 *
 * - user: objeto com `imagem` (caminho salvo no banco).
 * - size: diâmetro em pixels.
 */
export default function Avatar({ user, size = 40, className = '' }) {
  const src = imageUrl(user?.imagem);
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <span className={`avatar ${className}`.trim()} style={{ '--avatar-size': `${size}px` }}>
      {showImage ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} />
      ) : (
        <UserRound aria-hidden="true" focusable="false" size={Math.round(size * 0.6)} />
      )}
    </span>
  );
}
