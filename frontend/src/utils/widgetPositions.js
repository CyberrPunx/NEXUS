import { RESET_WIDGETS_EVENT, VLIBRAS_POSITION_KEY } from './widgetDrag.js';

// Restaura a posição dos botões de acessibilidade (VLibras e SeeB) para o canto original.
// Tudo fica no navegador (localStorage); nada vai para o servidor.
//
// Só a POSIÇÃO é restaurada: as outras escolhas do SeeB (tamanho do texto, contraste...) não mudam.

const SEEB_STORAGE_KEY = 'seeb.settings'; // o SeeB guarda todas as configurações dele neste item
const SEEB_DEFAULT_PRESET = 'right-center'; // posição original do SeeB (centro do lado direito)

// Plano B, quando o SeeB ainda não carregou: corrige só a posição no que ele já tinha guardado,
// para valer na próxima vez que carregar.
function resetSeebInStorage(preset) {
  try {
    const raw = localStorage.getItem(SEEB_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return;
    saved.widgetPositionPreset = preset;
    saved.widgetPositionX = null;
    saved.widgetPositionY = null;
    localStorage.setItem(SEEB_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* sem armazenamento ou valor inválido: nada a corrigir */
  }
}

/**
 * Volta os dois botões para o canto original e esquece as posições guardadas.
 * Devolve { vlibras, seeb }: true quando o botão estava na tela e voltou na hora;
 * false quando o widget ainda não carregou (as posições guardadas foram apagadas e valem no
 * próximo carregamento da página).
 */
export function resetWidgetPositions() {
  // VLibras: apaga a posição guardada e avisa o arraste (utils/widgetDrag.js) para recolocar o botão.
  try {
    localStorage.removeItem(VLIBRAS_POSITION_KEY);
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new Event(RESET_WIDGETS_EVENT));
  const vlibras = Boolean(window.VLibrasWidget?.access);

  // SeeB: usa os próprios métodos dele (a mesma coisa que acontece ao escolher uma posição no painel dele).
  const host = document.querySelector('seeb-widget');
  const preset = host?.DEFAULT_SETTINGS?.widgetPositionPreset ?? SEEB_DEFAULT_PRESET;
  const settings = host?.currentSettings;
  const live = Boolean(settings) && typeof host.applyWidgetPosition === 'function';

  if (live) {
    settings.widgetPositionPreset = preset;
    settings.widgetPositionX = null;
    settings.widgetPositionY = null;
    host.applyWidgetPosition(settings);
    if (typeof host.saveSettings === 'function') host.saveSettings();
    else resetSeebInStorage(preset);
  } else {
    resetSeebInStorage(preset);
  }

  return { vlibras, seeb: live };
}
