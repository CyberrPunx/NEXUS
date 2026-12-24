// Perguntas no terminal, sem biblioteca externa.
// - hidden: true  -> não mostra o que é digitado (para senhas).
// Aceita colar texto, Backspace e Ctrl+C (cancela).

export function prompt(question, { hidden = false } = {}) {
  const { stdin, stdout } = process;

  if (!stdin.isTTY) {
    return Promise.reject(new Error('Execute este comando em um terminal interativo (CMD, PowerShell, etc.).'));
  }

  return new Promise((resolve, reject) => {
    let value = '';
    stdout.write(question);

    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();

    function finish() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    }

    function onData(chunk) {
      // Teclas especiais (setas, Delete...) chegam como sequências que começam com ESC: remove.
      const clean = chunk.replace(/\u001b(\[[0-9;]*[A-Za-z~]|O[A-Za-z])/g, '');
      if (clean.length === 0 || clean.startsWith('\u001b')) return;

      for (const char of clean) {
        if (char === '\r' || char === '\n') {
          finish();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') {
          // Ctrl+C
          finish();
          stdout.write('\n');
          reject(new Error('Cancelado pelo usuário.'));
          return;
        }
        if (char === '\u007f' || char === '\b') {
          // Backspace
          if (value.length > 0) {
            value = [...value].slice(0, -1).join('');
            if (!hidden) stdout.write('\b \b');
          }
          continue;
        }
        if (char < ' ') continue; // outros caracteres de controle
        value += char;
        if (!hidden) stdout.write(char);
      }
    }

    stdin.on('data', onData);
  });
}