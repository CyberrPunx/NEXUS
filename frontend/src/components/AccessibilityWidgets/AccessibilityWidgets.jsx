import { useEffect } from 'react';
import { loadScript } from '../../utils/loadScript.js';
import {
  VLIBRAS_POSITION_KEY,
  addSeebTouchDrag,
  makeDraggable,
  waitFor,
  keepSeebInViewport,
} from '../../utils/widgetDrag.js';
import { applyWidgetVisibility } from '../../utils/widgetVisibility.js';

const VLIBRAS_APP = 'https://vlibras.gov.br/app';
const SEEB_SCRIPT = 'https://seeb-widget.pages.dev/widget.js';

/**
 * Widgets externos de acessibilidade (VLibras + SeeB). Não renderiza nada na tela:
 * os dois widgets criam o próprio botão e o colocam direto no <body>.
 *
 * - Sem sobreposição: o VLibras fica no lado ESQUERDO ('L') e o SeeB no direito.
 * - Arrastar: o botão do VLibras ganha arraste (mouse e toque) e o ícone do SeeB, que já
 *   arrasta com o mouse, ganha o arraste por toque. Veja utils/widgetDrag.js.
 * - Mostrar/esconder: cada widget pode ser ativado ou desativado em Configurações > Acessibilidade
 *   (utils/widgetVisibility.js). Isso só esconde o botão; o carregamento abaixo continua igual.
 * - Ficam acima dos modais do sistema (z-index altíssimo nos dois), então continuam clicáveis.
 */
export default function AccessibilityWidgets() {
  useEffect(() => {
    const abort = new AbortController();
    const cleanups = [];

    loadScript(`${VLIBRAS_APP}/vlibras-plugin.js`)
      .then(async () => {
        // Evita criar o widget duas vezes (StrictMode / remontagem)
        if (!window.__vlibrasIniciado) {
          window.__vlibrasIniciado = true;
          new window.VLibras.Widget({ rootPath: VLIBRAS_APP, position: 'L' });
        }

        // O VLibras cria o botão alguns milissegundos depois: esperamos ele existir.
        const widget = await waitFor(
          () => (window.VLibrasWidget?.access && window.VLibrasWidget?.initBtn ? window.VLibrasWidget : null),
          { signal: abort.signal },
        );
        applyWidgetVisibility(); // se a pessoa desativou o VLibras, o botão recém-criado já nasce escondido
        if (widget && !abort.signal.aborted) {
          cleanups.push(
            makeDraggable({ container: widget.access, handle: widget.initBtn, storageKey: VLIBRAS_POSITION_KEY }),
          );
        }
      })
      .catch((err) => console.error('Falha ao carregar o VLibras:', err));

    loadScript(SEEB_SCRIPT)
      .then(async () => {
        const host = await waitFor(() => document.querySelector('seeb-widget'), { signal: abort.signal });
        applyWidgetVisibility();
        if (host && !abort.signal.aborted) cleanups.push(addSeebTouchDrag(host));
        cleanups.push(keepSeebInViewport(host));
      })
      .catch((err) => console.error('Falha ao carregar o widget Seeb:', err));

    return () => {
      abort.abort();
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}