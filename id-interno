function idInternoNumerico(origen, clave) {
  if (clave === null || clave === undefined || clave === "") return "-";

  // La misma clave de origen produce la misma referencia en ambas aplicaciones.
  let hash = 2166136261;
  const semilla = origen + ":" + String(clave);
  for (let i = 0; i < semilla.length; i++) {
    hash = Math.imul(hash ^ semilla.charCodeAt(i), 16777619);
  }
  return String(1000000 + (hash >>> 0) % 9000000);
}
