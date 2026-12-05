// Historial de cambios para Ctrl+Z. Vive solo mientras la app está abierta.
function createUndo(limit = 30) {
  const stack = [];
  return {
    push(key, prev, next) {
      if (JSON.stringify(prev) === JSON.stringify(next)) return false;
      stack.push({ key, prev, next });
      if (stack.length > limit) stack.shift();
      return true;
    },
    pop() {
      return stack.pop() || null;
    },
    get size() {
      return stack.length;
    },
  };
}

module.exports = { createUndo };
