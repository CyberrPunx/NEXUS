// Mostrar ou esconder os widgets de acessibilidade (VLibras e SeeB), cada um por conta própria.
//
// IMPORTANTE: aqui só se controla a EXIBIÇÃO. Os dois continuam sendo carregados e iniciados
// normalmente (components/AccessibilityWidgets); esconder usa "display: none", então nada é
// removido, nenhuma integração é desligada e as escolhas e posições deles ficam guardadas.
// Ao mostrar de novo, o widget volta exatamente como estava.
//
// A escolha fica guardada só neste navegador (localStorage), como a posição dos botões.
// Padrão: os dois ativados.

export const WIDGET_VISIBILITY_KEY = 'nexus.widgetVisibility';
export const WIDGETS = ['vlibras', 'seeb'];

const STYLE_ID = 'nexus-widget-visibility';
// O VLibras cria <div vw>…</div>; o SeeB é o elemento <seeb-widget>. As regras valem mesmo que o
// widget ainda não tenha carregado (assim ele nunca "pisca" na tela de quem o desativou).
const STYLE_RULES = `
html[data-nexus-hide-vlibras] [vw] { display: none !important; }
html[data-nexus-hide-seeb] seeb-widget { display: none !important; }
`;

const listeners = new Set();
let state = read();

function read() {
  const result = { vlibras: true, seeb: true };
  try {
    const saved = JSON.parse(localStorage.getItem(WIDGET_VISIBILITY_KEY));
    if (saved && typeof saved === 'object') {
      for (const name of WIDGETS) if (typeof saved[name] === 'boolean') result[name] = saved[name];
    }
  } catch {
    /* sem armazenamento ou valor inválido: os dois ficam ativados */
  }
  return result;
}

function save() {
  try {
    localStorage.setItem(WIDGET_VISIBILITY_KEY, JSON.stringify(state));
  } catch {
    /* sem armazenamento (modo privado, etc.): vale só até recarregar a página */
  }
}

// Esconde/mostra o contêiner do VLibras que o próprio código já usa (VLibrasWidget.access), caso
// a regra de CSS acima não o alcance (por exemplo, se ele estiver dentro de um Shadow DOM).
function applyToVlibrasContainer(visible) {
  const access = window.VLibrasWidget?.access;
  if (!access?.style) return;
  if (visible) access.style.removeProperty('display');
  else access.style.setProperty('display', 'none', 'important');
}

/**
 * Aplica a escolha atual na tela. É seguro chamar quantas vezes quiser; o AccessibilityWidgets
 * chama de novo quando cada widget termina de carregar.
 */
export function applyWidgetVisibility() {
  if (typeof document === 'undefined') return;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = STYLE_RULES;
    document.head.appendChild(style);
  }

  const root = document.documentElement;
  for (const name of WIDGETS) {
    root.toggleAttribute(`data-nexus-hide-${name}`, !state[name]);
  }
  applyToVlibrasContainer(state.vlibras);
}

/** Escolha atual: { vlibras: boolean, seeb: boolean }. O objeto só muda quando a escolha muda. */
export function getWidgetVisibility() {
  return state;
}

/** Avisa quando a escolha muda (serve ao useSyncExternalStore). Devolve a função que cancela. */
export function subscribeWidgetVisibility(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  applyWidgetVisibility();
  listeners.forEach((listener) => listener());
}

/** Mostra (true) ou esconde (false) um widget; o outro não é afetado. */
export function setWidgetVisible(name, visible) {
  if (!WIDGETS.includes(name) || state[name] === Boolean(visible)) return;
  const wasHidden = !state[name];
  state = { ...state, [name]: Boolean(visible) };
  save();
  emit();

  // Quem estava escondido pode ter perdido o ajuste ao tamanho da tela (girar o celular, redimensionar):
  // o aviso de "resize" faz o arraste e o SeeB trazerem o botão de volta para dentro da tela.
  if (wasHidden && visible) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}

if (typeof window !== 'undefined') {
  // Outra aba mudou a escolha: acompanha na hora.
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== WIDGET_VISIBILITY_KEY) return;
    state = read();
    emit();
  });
  applyWidgetVisibility();
}
