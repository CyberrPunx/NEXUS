// Torna os widgets de acessibilidade (VLibras e SeeB) arrastáveis, sem alterar o código deles.
//
// - VLibras: o botão não se arrasta sozinho. Aqui adicionamos o arraste (mouse, toque e caneta)
//   movendo o contêiner com CSS "transform", o que não mexe no posicionamento original dele.
// - SeeB: o ícone já arrasta com o MOUSE (e guarda a posição). Aqui só adicionamos o TOQUE,
//   reaproveitando o próprio método de arraste do SeeB.
//
// Arrastar é um recurso extra: os dois widgets continuam funcionando normalmente sem ele.

// Onde o arraste do VLibras lembra a posição (usado também pela tela de Acessibilidade).
export const VLIBRAS_POSITION_KEY = 'nexus.widgetPosition.vlibras';

// Evento que a tela de Acessibilidade dispara para o VLibras voltar ao canto original na hora.
export const RESET_WIDGETS_EVENT = 'nexus:reset-widget-positions';

const DRAG_THRESHOLD = 5; // px: movimentos menores que isso contam como clique, não como arraste

// Espera algo existir (os widgets criam seus botões alguns instantes depois de carregar).
// Devolve o valor, ou null se estourar o tempo ou for cancelado (signal).
export function waitFor(getValue, { timeout = 10000, interval = 100, signal } = {}) {
  return new Promise((resolve) => {
    const startedAt = Date.now();

    function check() {
      if (signal?.aborted) return resolve(null);
      const value = getValue();
      if (value) return resolve(value);
      if (Date.now() - startedAt >= timeout) return resolve(null);
      setTimeout(check, interval);
      return undefined;
    }

    check();
  });
}

function readOffset(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) return { x: saved.x, y: saved.y };
  } catch {
    /* sem armazenamento ou valor inválido: começa na posição original */
  }
  return { x: 0, y: 0 };
}

function saveOffset(storageKey, offset) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(offset));
  } catch {
    /* sem armazenamento (modo privado, etc.): a posição só vale até recarregar */
  }
}

/**
 * Torna arrastável um elemento com position: fixed.
 *
 * - container: o elemento que se move (no VLibras, #vlibras-access).
 * - handle: o botão que a pessoa segura (no VLibras, #vlibras-button).
 * - storageKey: onde lembrar a posição (localStorage). Só guarda dois números.
 *
 * Um clique (sem arrastar) continua funcionando; depois de arrastar, o clique é descartado
 * para o widget não abrir sem querer. Devolve uma função que desfaz tudo.
 */
export function makeDraggable({ container, handle, storageKey }) {
  let offset = readOffset(storageKey); // deslocamento em relação à posição original
  let drag = null; // dados do arraste em andamento
  let suppressClick = false;

  const original = {
    transform: container.style.transform,
    transition: container.style.transition,
    userSelect: container.style.userSelect,
    touchAction: handle.style.touchAction,
  };

  // O VLibras usa "transition: all .5s": sem isto o botão ficaria "atrasado" atrás do dedo/mouse.
  // Mantemos só a animação de largura (o efeito de expandir ao passar o mouse).
  container.style.transition = 'width 0.5s ease';
  container.style.userSelect = 'none';
  // Sem isto, arrastar com o dedo rolaria a página em vez de mover o botão.
  handle.style.touchAction = 'none';

  const apply = () => {
    container.style.transform = offset.x === 0 && offset.y === 0 ? original.transform : `translate(${offset.x}px, ${offset.y}px)`;
  };

  // Mantém o botão inteiro dentro da tela. "base" é a posição do botão SEM o deslocamento.
  function clamp(next, base) {
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const minX = -base.left;
    const minY = -base.top;
    const maxX = Math.max(minX, viewportWidth - base.width - base.left);
    const maxY = Math.max(minY, viewportHeight - base.height - base.top);
    return {
      x: Math.min(Math.max(next.x, minX), maxX),
      y: Math.min(Math.max(next.y, minY), maxY),
    };
  }

  function measureBase() {
    const rect = handle.getBoundingClientRect();
    return { left: rect.left - offset.x, top: rect.top - offset.y, width: rect.width, height: rect.height };
  }

  function onPointerDown(event) {
    if (drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: { ...offset },
      base: measureBase(),
      moved: false,
    };
    handle.setPointerCapture?.(event.pointerId); // continua recebendo o movimento mesmo fora do botão
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

    drag.moved = true;
    offset = clamp({ x: drag.origin.x + dx, y: drag.origin.y + dy }, drag.base);
    apply();
  }

  function onPointerEnd(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const { moved } = drag;
    drag = null;
    try {
      handle.releasePointerCapture?.(event.pointerId);
    } catch {
      /* captura já liberada */
    }

    if (moved) {
      saveOffset(storageKey, offset);
      // O navegador dispara um "click" logo depois de soltar: descartamos esse clique.
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
    }
  }

  // Captura o clique ANTES de chegar ao botão, para impedir o "abrir" depois de um arraste.
  function onClickCapture(event) {
    if (!suppressClick) return;
    suppressClick = false;
    event.stopPropagation();
    event.preventDefault();
  }

  // Evita o "fantasma" de arrastar imagem do navegador.
  const onDragStart = (event) => event.preventDefault();

  // Se a janela mudar de tamanho (ou girar o celular), traz o botão de volta para a tela.
  function onResize() {
    offset = clamp(offset, measureBase());
    apply();
    saveOffset(storageKey, offset);
  }

  // Restaurar posição: volta ao canto original e esquece a posição guardada.
  function onReset() {
    drag = null;
    offset = { x: 0, y: 0 };
    apply();
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* sem armazenamento: nada a esquecer */
    }
  }

  handle.addEventListener('pointerdown', onPointerDown);
  handle.addEventListener('pointermove', onPointerMove);
  handle.addEventListener('pointerup', onPointerEnd);
  handle.addEventListener('pointercancel', onPointerEnd);
  container.addEventListener('click', onClickCapture, true);
  container.addEventListener('dragstart', onDragStart);
  window.addEventListener('resize', onResize);
  window.addEventListener(RESET_WIDGETS_EVENT, onReset);

  // Posição lembrada de uma visita anterior (já corrigida para a tela atual).
  offset = clamp(offset, measureBase());
  apply();

  return function cleanup() {
    handle.removeEventListener('pointerdown', onPointerDown);
    handle.removeEventListener('pointermove', onPointerMove);
    handle.removeEventListener('pointerup', onPointerEnd);
    handle.removeEventListener('pointercancel', onPointerEnd);
    container.removeEventListener('click', onClickCapture, true);
    container.removeEventListener('dragstart', onDragStart);
    window.removeEventListener('resize', onResize);
    window.removeEventListener(RESET_WIDGETS_EVENT, onReset);
    container.style.transform = original.transform;
    container.style.transition = original.transition;
    container.style.userSelect = original.userSelect;
    handle.style.touchAction = original.touchAction;
  };
}

/**
 * Adiciona o arraste por TOQUE ao ícone do SeeB (ele só entende mouse).
 *
 * Em vez de reescrever o arraste, "traduzimos" o dedo em eventos de mouse para o método
 * startDrag do próprio SeeB, que já cuida de limites, de salvar a posição e de abrir o painel
 * num toque simples. Se uma versão futura do SeeB mudar esse método, esta função não faz nada
 * (o SeeB continua funcionando normalmente, só sem arrastar por toque).
 *
 * host: o elemento <seeb-widget>. Devolve uma função que desfaz tudo.
 */
export function addSeebTouchDrag(host) {
  const icon = host?.shadowRoot?.getElementById('a11y-icon');
  if (!icon || typeof host.startDrag !== 'function') return () => {};

  // Sem isto, arrastar com o dedo rolaria a página.
  const style = document.createElement('style');
  style.textContent = '#a11y-icon { touch-action: none; }';
  host.shadowRoot.appendChild(style);

  let activeTouchId = null;

  const findTouch = (touches) => Array.from(touches).find((touch) => touch.identifier === activeTouchId);
  const mouseEvent = (type, touch) =>
    new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: touch.clientX, clientY: touch.clientY });

  function onTouchStart(event) {
    if (activeTouchId !== null || event.touches.length !== 1) return;
    const touch = event.touches[0];
    activeTouchId = touch.identifier;
    host.startDrag({ button: 0, clientX: touch.clientX, clientY: touch.clientY, preventDefault() {} });
  }

  function onTouchMove(event) {
    const touch = findTouch(event.changedTouches);
    if (!touch) return;
    event.preventDefault();
    document.dispatchEvent(mouseEvent('mousemove', touch));
  }

  function onTouchEnd(event) {
    const touch = findTouch(event.changedTouches);
    if (!touch) return;
    activeTouchId = null;
    // preventDefault: o navegador não gera um "mouse" e um clique extras depois do toque.
    event.preventDefault();
    document.dispatchEvent(mouseEvent('mouseup', touch));
  }

  icon.addEventListener('touchstart', onTouchStart, { passive: true });
  icon.addEventListener('touchmove', onTouchMove, { passive: false });
  icon.addEventListener('touchend', onTouchEnd, { passive: false });
  icon.addEventListener('touchcancel', onTouchEnd, { passive: false });

  return function cleanup() {
    icon.removeEventListener('touchstart', onTouchStart);
    icon.removeEventListener('touchmove', onTouchMove);
    icon.removeEventListener('touchend', onTouchEnd);
    icon.removeEventListener('touchcancel', onTouchEnd);
    style.remove();
  };
}

export function keepSeebInViewport(host) {
  const container = host?.shadowRoot?.getElementById('a11y-container');
  if (!container || !host.currentSettings || typeof host.applyWidgetPosition !== 'function') {
    return () => {};
  }
  let wanted = null;  // posição escolhida pela pessoa (pode estar fora da tela agora)
  let applied = null; // última posição aplicada por este código

  function fit() {
    const s = host.currentSettings;
    const { widgetPositionPreset: preset, widgetPositionX: x, widgetPositionY: y } = s;
    if (preset !== 'custom' || !Number.isFinite(x) || !Number.isFinite(y)) {
      wanted = null;
      applied = null;
      return;
    }
    if (!applied || x !== applied.x || y !== applied.y) wanted = { x, y };
    const maxX = Math.max(0, document.documentElement.clientWidth - container.offsetWidth);
    const maxY = Math.max(0, document.documentElement.clientHeight - container.offsetHeight);
    const next = {
      x: Math.min(Math.max(wanted.x, 0), maxX),
      y: Math.min(Math.max(wanted.y, 0), maxY),
    };
    applied = next;
    if (next.x !== x || next.y !== y) {
      s.widgetPositionX = next.x;
      s.widgetPositionY = next.y;
      host.applyWidgetPosition(s);
    }
  }

  fit();
  window.addEventListener('resize', fit);
  return () => window.removeEventListener('resize', fit);
}