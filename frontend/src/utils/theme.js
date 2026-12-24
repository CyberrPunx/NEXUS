// Tema da interface (escuro ou claro).
//
// O tema vale para o documento todo: o atributo data-theme no <html> troca o valor das variáveis
// de cor definidas em styles/variables.css; nenhum componente precisa saber qual tema está ativo.
// A escolha fica guardada só neste navegador (localStorage), como a posição dos botões de
// acessibilidade. Padrão: escuro.
//
// O index.html tem um pequeno script que aplica o tema ANTES da tela aparecer (para não piscar
// escuro e depois claro ao recarregar). Ele repete a regra de leitura daqui; se mudar a chave ou
// os valores, mude nos dois lugares.

export const THEME_KEY = 'nexus.theme';
export const THEMES = ['dark', 'light'];
export const DEFAULT_THEME = 'dark';

// Cor da barra do navegador no celular (meta theme-color): a mesma do fundo de cada tema.
const BROWSER_BAR_COLORS = { dark: '#031a30', light: '#f1f6fb' };

const listeners = new Set();

function read() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (THEMES.includes(saved)) return saved;
  } catch {
    /* sem armazenamento ou valor inválido: usa o padrão */
  }
  return DEFAULT_THEME;
}

let current = read();

/** Coloca o tema na tela (atributo no <html> e cor da barra do navegador). */
export function applyTheme() {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', current);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_BAR_COLORS[current]);
}

/** Tema atual: 'dark' ou 'light'. */
export function getTheme() {
  return current;
}

/** Avisa quando o tema muda (serve ao useSyncExternalStore). Devolve a função que cancela. */
export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  applyTheme();
  listeners.forEach((listener) => listener());
}

/** Troca o tema na hora e guarda a escolha. */
export function setTheme(theme) {
  if (!THEMES.includes(theme) || theme === current) return;
  current = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* sem armazenamento (modo privado, etc.): vale só até recarregar a página */
  }
  emit();
}

if (typeof window !== 'undefined') {
  // Outra aba trocou o tema: acompanha na hora.
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== THEME_KEY) return;
    const next = read();
    if (next === current) return;
    current = next;
    emit();
  });
  applyTheme();
}
