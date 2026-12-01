const PET_FIREBASE_CONFIG = {
  apiKey:            "AIzaSyBbyXM9ACKqr9htqyHF4HcnbJH25V3XNAg",
  authDomain:        "lpolanco-a925b.firebaseapp.com",
  projectId:         "lpolanco-a925b",
  storageBucket:     "lpolanco-a925b.firebasestorage.app",
  messagingSenderId: "1018994166941",
  appId:             "1:1018994166941:web:b3c280f257b29251fe1874",
  measurementId:     "G-DJBH4VJ5CK"
};
let petActivo = false;
let petRegistros = [];
let petColeccion;
let petEscucha;
let petCargando = false;
let petError = "";
let petGuardando = false;

function puedeVerPet() {
  return currentUser?.role === "admin" ||
    (currentUser?.role === "sede" && normalizarTexto(currentUser.sede) === "polanco");
}

function salirVistaPet() {
  petActivo = false;
  $("tablaPet").classList.add("hidden");
  $("btnNuevoPet").classList.add("hidden");
  $("btnVistaPet").classList.remove("active");
  $("btnVistaPet").setAttribute("aria-pressed", "false");
}

async function seleccionarVistaPet() {
  if (!puedeVerPet()) return;
  seleccionarVistaLmp(false);
  petActivo = true;
  ["tablaSanare", "importSede", "btnImportarExcel", "btnExportarExcel", "btnNuevoRegistro"]
    .forEach(id => $(id)?.classList.add("hidden"));
  $("tablaPet").classList.remove("hidden");
  $("btnVistaPet").classList.add("active");
  $("btnVistaPet").setAttribute("aria-pressed", "true");
  iniciarDatosPet();
  renderPetSai();
}

async function iniciarDatosPet() {
  if (!puedeVerPet() || petEscucha || petCargando) return;
  petCargando = true;
  petError = "";
  renderPetSai();
  try {
    const app = firebase.apps.find(item => item.name === "sai-pet") ||
      firebase.initializeApp(PET_FIREBASE_CONFIG, "sai-pet");
    const auth = app.auth();
    if (!auth.currentUser) await auth.signInAnonymously();
    petColeccion = app.firestore().collection("pet_unam");
    petEscucha = petColeccion.onSnapshot(snapshot => {
      petRegistros = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      petCargando = false;
      petError = "";
      applyFilters();
    }, () => {
      petEscucha = null;
      petCargando = false;
      petError = "No se pudieron cargar los registros PET de Polanco. Selecciona PET para reintentar.";
      applyFilters();
    });
  } catch {
    petCargando = false;
    petError = "No fue posible conectar con PET de Polanco. Selecciona PET para reintentar.";
    applyFilters();
  }
}

function filasPetFiltradas() {
  if (!puedeVerPet()) return [];
  const desde = $("filtroFechaInicio").value;
  const hasta = $("filtroFechaFin").value;
  const texto = normalizarTexto($("filtroTexto").value);
  const sede = $("filtroSede")?.value || "";
  return petRegistros.filter(r =>
    (!sede || normalizarTexto(sede) === "polanco") &&
    (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta) &&
    (!texto || normalizarTexto([r.nombre, r.tipo, r.notas].join(" ")).includes(texto))
  );
}

function resumenPet() {
  const filas = filasPetFiltradas();
  let pagado = 0;
  let cotizado = 0;
  let conPago = 0;
  for (const fila of filas) {
    const pago = Number(fila.pagado);
    const cotizacion = Number(fila.cotizado);
    if (Number.isFinite(pago) && pago > 0) {
      pagado += pago;
      conPago++;
    }
    if (Number.isFinite(cotizacion)) cotizado += cotizacion;
  }
  return { pagado, cotizado, conPago, registros: filas.length };
}

function mostrarKpiPet(prefijo, pet) {
  $(prefijo + "PetCard").classList.toggle("hidden", !puedeVerPet());
  $(prefijo + "PetMonto").textContent = petCargando || petError ? "—" : formatearMoneda(pet.pagado);
  $(prefijo + "PetDetalle").textContent = petCargando ? "Cargando PET…" : petError ||
    `${pet.registros} registro(s) · Cotizado: ${formatearMoneda(pet.cotizado)}`;
}

function renderPetSai() {
  if (!petActivo || !puedeVerPet()) return;
  const filas = filasPetFiltradas().sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  const estado = petError || (petCargando ? "Cargando registros PET…" : "");
  $("btnNuevoPet").classList.toggle("hidden", Boolean(estado));
  $("contadorFilas").textContent = estado ? "" : `${filas.length} registros`;
  $("tablaPetBody").innerHTML = !estado && filas.length ? filas.map((r, i) => `
    <tr><td>${i + 1}</td><td>${escapeHtml(r.fecha || "")}</td>
    <td>${escapeHtml(idInternoNumerico("PET", r.id))}</td>
    <td>${escapeHtml(r.nombre || "Sin nombre")}</td><td>${escapeHtml(r.tipo || "")}</td>
    <td>${formatearMoneda(Number(r.cotizado) || 0)}</td><td>${formatearMoneda(Number(r.pagado) || 0)}</td>
    <td>${formatearMoneda(Number(r.participacion) || 0)}</td><td>${escapeHtml(r.estatus || "Pendiente")}</td>
    <td>${escapeHtml(r.notas || "")}</td><td>
    <button type="button" class="action-btn" data-pet-editar="${escapeHtml(r.id)}">Editar</button>
    ${currentUser.role === "admin" ? `<button type="button" class="action-btn" data-pet-borrar="${escapeHtml(r.id)}">Eliminar</button>` : ""}
    </td></tr>`).join("") : `<tr><td colspan="11">${escapeHtml(estado || "Sin registros PET para estos filtros.")}</td></tr>`;
}

function abrirPetSai(registro) {
  const form = $("formPet");
  form.reset();
  form.dataset.id = registro?.id || "";
  $("tituloPet").textContent = registro ? "Editar registro PET" : "Nuevo registro PET";
  if (registro) {
    for (const campo of form.elements) {
      if (campo.name) campo.value = registro[campo.name] ?? campo.defaultValue ?? "";
    }
  }
  $("drawerPet").classList.remove("hidden");
  $("drawerPetBackdrop").classList.remove("hidden");
}

function cerrarPetSai() {
  if (petGuardando) return;
  $("drawerPet").classList.add("hidden");
  $("drawerPetBackdrop").classList.add("hidden");
}

document.addEventListener("DOMContentLoaded", () => {
  $("btnVistaPet").addEventListener("click", seleccionarVistaPet);
  $("btnNuevoPet").addEventListener("click", () => abrirPetSai());
  $("btnCerrarPet").addEventListener("click", cerrarPetSai);
  $("drawerPetBackdrop").addEventListener("click", cerrarPetSai);
  $("tablaPetBody").addEventListener("click", async event => {
    if (!puedeVerPet() || !petColeccion) return;
    const editar = event.target.closest("[data-pet-editar]");
    const borrar = event.target.closest("[data-pet-borrar]");
    if (editar) {
      const registro = petRegistros.find(r => r.id === editar.dataset.petEditar);
      if (registro) abrirPetSai(registro);
    }
    if (borrar && currentUser.role === "admin" && confirm("¿Eliminar este registro PET también de Polanco?")) {
      borrar.disabled = true;
      try { await petColeccion.doc(borrar.dataset.petBorrar).delete(); }
      catch { showToast("No se pudo eliminar el registro PET.", "error"); }
      finally { borrar.disabled = false; }
    }
  });
  $("formPet").addEventListener("submit", async event => {
    event.preventDefault();
    if (!puedeVerPet() || !petColeccion || petGuardando) return;
    const form = event.currentTarget;
    const datos = Object.fromEntries(new FormData(form));
    datos.nombre = datos.nombre.trim();
    if (!datos.nombre) return showToast("Escribe el nombre del paciente.", "error");
    datos.notas = datos.notas.trim();
    datos.categoria = "PET UNAM";
    datos._ts = firebase.firestore.FieldValue.serverTimestamp();
    const boton = $("btnGuardarPet");
    petGuardando = boton.disabled = true;
    try {
      if (form.dataset.id) await petColeccion.doc(form.dataset.id).update(datos);
      else await petColeccion.add(datos);
      petGuardando = false;
      cerrarPetSai();
      showToast("Registro PET guardado para Polanco.", "success");
    } catch {
      showToast("No se pudo guardar el registro PET.", "error");
    } finally {
      petGuardando = boton.disabled = false;
    }
  });
});
