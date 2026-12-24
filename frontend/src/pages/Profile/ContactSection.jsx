import { Link2, Mail, Phone } from 'lucide-react';
import { useState } from 'react';

// Quantos itens de contato aparecem antes do "...ver mais".
export const CONTACT_VISIBLE = 3;

// Só endereços http/https viram link clicável. O servidor já recusa os outros, mas se algum dia
// chegar um endereço estranho (ex.: "javascript:...") ele aparece como texto, nunca como link.
const safeHref = (url) => (/^https?:\/\//i.test(url) ? url : null);

/** Contato: e-mail, telefone e links personalizados (cada um com o nome que a pessoa escolheu). */
export default function ContactSection({ contact }) {
  const [expanded, setExpanded] = useState(false);

  const items = [];
  if (contact.email) items.push({ key: 'email', icon: Mail, text: contact.email, href: `mailto:${contact.email}`, kind: 'E-mail' });
  if (contact.telefone) {
    items.push({ key: 'phone', icon: Phone, text: contact.telefone, href: `tel:${contact.telefone.replace(/[^\d+]/g, '')}`, kind: 'Telefone' });
  }
  for (const link of contact.links) {
    items.push({ key: `link-${link.id}`, icon: Link2, text: link.titulo, href: safeHref(link.url), external: true, title: link.url, kind: 'Link' });
  }

  const visible = expanded ? items : items.slice(0, CONTACT_VISIBLE);

  return (
    <>
      <ul className="profile-contact">
        {visible.map(({ key, icon: Icon, text, href, external, title }) => (
          <li key={key} className="profile-contact__item">
            <Icon aria-hidden="true" focusable="false" size={18} />
            {href ? (
              <a
                className="profile-contact__link"
                href={href}
                title={title}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {text}
              </a>
            ) : (
              <span className="profile-contact__text">{text}</span>
            )}
          </li>
        ))}
      </ul>
      {items.length > CONTACT_VISIBLE && (
        <button type="button" className="profile-more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'ver menos' : '...ver mais'}
        </button>
      )}
    </>
  );
}
