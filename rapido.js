// Reckly · Registro rápido (lo abre el atajo del iPhone con "Mostrar página web").
// Recibe la URL de la bandeja y su clave en el fragmento #c=<base64url(JSON)>: el
// fragmento nunca viaja a ningún servidor. Envía el movimiento directo a la bandeja
// del usuario; Reckly lo importa la próxima vez que se abra.
(function(){
  'use strict';
  const URL_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]{1,100}\/|macros\/)s\/[A-Za-z0-9_-]{20,200}\/exec$/;
  const CLAVE_RE = /^[a-f0-9]{48}$/;
  const CATEGORIAS = {
    Ingreso: [['Sueldo','💼'],['Freelance / Trabajo independiente','💻'],['Negocio propio','🏪'],['Arriendos recibidos','🏠'],['Inversiones / Rendimientos','📈'],['Regalo o ayuda familiar','🎁'],['Devolución / Reembolso','↩️'],['Venta de artículos','🛒'],['Otro ingreso','➕']],
    Egreso: [['Vivienda','🏠'],['Servicios públicos','💡'],['Alimentación / Mercado','🍽️'],['Transporte','🚗'],['Educación','🎓'],['Salud','🏥'],['Entretenimiento','🎬'],['Ropa y calzado','👕'],['Cuidado personal','💇'],['Suscripciones','📱'],['Tecnología','💻'],['Mascotas','🐾'],['Viajes','✈️'],['Regalos y donaciones','🎁'],['Impuestos','🧾'],['Otro gasto','➕']]
  };
  const $ = id => document.getElementById(id);
  let config = null, tipo = 'Egreso', cuenta = '';

  // ---- Configuración desde el fragmento ----
  try{
    const m = /(?:^#|&)c=([A-Za-z0-9_-]{20,600})/.exec(location.hash);
    if(m){
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
      const json = new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
      const c = JSON.parse(json);
      if(c && URL_RE.test(c.u) && CLAVE_RE.test(c.k)) config = { url: c.u, clave: c.k };
    }
  }catch(e){ config = null; }
  if(!config){ $('vistaError').hidden = false; return; }
  $('vistaForm').hidden = false;

  // ---- Utilidades ----
  function guardarLocal(k, v){ try{ localStorage.setItem('reckly-rapido-' + k, v); }catch(e){} }
  function leerLocal(k){ try{ return localStorage.getItem('reckly-rapido-' + k) || ''; }catch(e){ return ''; } }
  // Formato colombiano: punto de miles, coma decimal (acepta coma o punto al escribir).
  function formatear(v){
    let s = String(v || '').replace(/[^\d.,]/g, '');
    if(/\.$/.test(s) && !s.includes(',')) s = s.slice(0, -1) + ',';
    const i = s.indexOf(',');
    let ent = (i >= 0 ? s.slice(0, i) : s).replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13);
    const dec = i >= 0 ? s.slice(i + 1).replace(/\D/g, '').slice(0, 2) : null;
    if(!ent && dec !== null) ent = '0';
    const e = ent ? Number(ent).toLocaleString('es-CO') : '';
    return dec === null ? e : e + ',' + dec;
  }
  function valorMonto(){
    const s = formatear($('monto').value), i = s.indexOf(',');
    const n = Number(((i >= 0 ? s.slice(0, i) : s).replace(/\D/g, '') || '0') + '.' + (i >= 0 ? s.slice(i + 1) || '0' : '0'));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }
  async function bandeja(cuerpo){
    let res;
    try{
      res = await fetch(config.url, { method: 'POST', redirect: 'follow', credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ clave: config.clave }, cuerpo)) });
    }catch(e){ throw new Error('No se pudo contactar tu bandeja. Revisa tu internet; si sigue fallando, abre Reckly › Ajustes › ⚡ Botones rápidos.'); }
    let j = null;
    try{ j = await res.json(); }catch(e){}
    if(!j) throw new Error('Tu bandeja no respondió bien. Ábrela en Reckly › Ajustes › ⚡ Botones rápidos.');
    if(!j.ok) throw new Error(String(j.error || 'No se pudo guardar'));
    return j;
  }

  // ---- Tipo ----
  function ponerTipo(t){
    tipo = t;
    $('tEgreso').classList.toggle('on', t === 'Egreso');
    $('tIngreso').classList.toggle('on', t === 'Ingreso');
    const g = $('guardar');
    g.textContent = t === 'Egreso' ? 'Guardar egreso' : 'Guardar ingreso';
    g.classList.toggle('ingreso', t === 'Ingreso');
    const sel = $('categoria'), previa = sel.value;
    sel.textContent = '';
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Sin categoría'; sel.appendChild(o0);
    CATEGORIAS[t].forEach(([v, e])=>{ const o = document.createElement('option'); o.value = v; o.textContent = e + ' ' + v; sel.appendChild(o); });
    if(CATEGORIAS[t].some(c=>c[0] === previa)) sel.value = previa;
  }
  $('tEgreso').onclick = ()=>ponerTipo('Egreso');
  $('tIngreso').onclick = ()=>ponerTipo('Ingreso');
  ponerTipo('Egreso');

  // ---- Monto ----
  $('monto').addEventListener('input', ()=>{ $('monto').value = formatear($('monto').value); $('msg').textContent = ''; });
  setTimeout(()=>{ try{ $('monto').focus(); }catch(e){} }, 250);

  // ---- Cuentas (las comparte Reckly con la bandeja) ----
  function pintarCuentas(lista){
    const box = $('cuentas');
    box.textContent = '';
    if(!lista.length){
      const d = document.createElement('div'); d.className = 'cargando';
      d.textContent = 'Abre Reckly una vez para que tus cuentas aparezcan aquí.';
      box.appendChild(d); return;
    }
    const ultima = leerLocal('cuenta');
    cuenta = lista.includes(ultima) ? ultima : (lista.length === 1 ? lista[0] : '');
    lista.forEach(nombre=>{
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = nombre;
      b.classList.toggle('on', nombre === cuenta);
      b.onclick = ()=>{ cuenta = nombre; [...box.children].forEach(x=>x.classList.toggle('on', x === b)); $('msg').textContent = ''; };
      box.appendChild(b);
    });
  }
  function cargarCuentas(){
    bandeja({ accion: 'cuentas' })
      .then(j=> pintarCuentas(Array.isArray(j.cuentas) ? j.cuentas.filter(c=>typeof c === 'string').slice(0, 200) : []))
      .catch(e=>{
        const box = $('cuentas'); box.textContent = '';
        const d = document.createElement('div'); d.className = 'cargando'; d.textContent = e.message + ' ';
        const r = document.createElement('button'); r.type = 'button'; r.className = 'sec'; r.textContent = 'Reintentar';
        r.style.marginTop = '8px'; r.onclick = ()=>{ box.innerHTML = '<div class="cargando">Cargando tus cuentas…</div>'; cargarCuentas(); };
        box.append(d, r);
      });
  }
  cargarCuentas();

  // ---- Guardar ----
  $('guardar').onclick = async ()=>{
    const monto = valorMonto();
    const msg = $('msg');
    if(!(monto > 0)){ msg.textContent = 'Escribe el monto.'; $('monto').focus(); return; }
    if(!cuenta){ msg.textContent = 'Elige la cuenta.'; return; }
    const g = $('guardar');
    g.disabled = true; g.textContent = 'Guardando…'; msg.textContent = '';
    try{
      const j = await bandeja({ accion: 'agregar', tipo, cuenta, monto, desc: $('desc').value.trim().slice(0, 200), cat: $('categoria').value });
      guardarLocal('cuenta', cuenta);
      $('vistaForm').hidden = true;
      $('vistaExito').hidden = false;
      $('exitoTitulo').textContent = tipo === 'Egreso' ? 'Egreso guardado' : 'Ingreso guardado';
      $('exitoTexto').textContent = String(j.mensaje || '').replace(/^✅\s*/, '') + ' Ya puedes cerrar esta ventana.';
    }catch(e){
      msg.textContent = e.message;
    }finally{
      g.disabled = false; ponerTipo(tipo);
    }
  };
  $('otro').onclick = ()=>{
    $('monto').value = ''; $('desc').value = ''; $('categoria').value = '';
    $('vistaExito').hidden = true; $('vistaForm').hidden = false;
    setTimeout(()=>{ try{ $('monto').focus(); }catch(e){} }, 100);
  };
})();
