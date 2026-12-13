// Reckly · Reporte mensual en Excel (.xlsx)
// Genera el archivo completo en el teléfono, sin librerías externas ni conexión: hojas con
// estilos, gráficos nativos de Excel y un ZIP sin compresión. Nada sale del dispositivo
// hasta que el usuario descarga o comparte el archivo.
(function(){
  'use strict';

  // ---------- Utilidades ----------
  const enc = new TextEncoder();
  function xml(s){
    // Escapa XML y quita caracteres de control que XML 1.0 no admite.
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function colLetra(n){ // 1 → A
    let s = '';
    while(n > 0){ const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  const ref = (r, c) => colLetra(c) + r;
  // Fecha local → número de serie de Excel (días desde 30/12/1899).
  function serial(d){
    const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
    return utc / 86400000 + 25569;
  }
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

  // ---------- Estilos ----------
  const C = { ink:'152238', inkSoft:'3C4A63', gris:'6B7A93', linea:'E4E8F0', menta:'2DD4A7', mentaOsc:'159A80',
    mentaSuave:'EAFBF5', papel:'F6F8FB', rojo:'DC2626', blanco:'FFFFFF', subt:'BFEFE0' };
  const FMT = { dinero:164, dineroGuion:165, pct:166, fecha:167, fechaHora:168, entero:169 };
  const S = {}; // nombre → índice de estilo
  const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], xfs = [];
  function font(o){
    fonts.push(`<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}<sz val="${o.sz || 10}"/><color rgb="FF${o.c || C.ink}"/><name val="Calibri"/><family val="2"/></font>`);
    return fonts.length - 1;
  }
  function fill(rgb){ fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`); return fills.length - 1; }
  function border(o){
    const lado = (n) => o[n] ? `<${n} style="${o[n][0]}"><color rgb="FF${o[n][1]}"/></${n}>` : `<${n}/>`;
    borders.push(`<border>${lado('left')}${lado('right')}${lado('top')}${lado('bottom')}<diagonal/></border>`);
    return borders.length - 1;
  }
  function estilo(nombre, o){
    const al = o.al || {};
    const attrs = Object.keys(al).map(k=>`${k}="${al[k]}"`).join(' ');
    xfs.push(`<xf numFmtId="${o.nf || 0}" fontId="${o.f || 0}" fillId="${o.fi || 0}" borderId="${o.bo || 0}" xfId="0"` +
      `${o.nf ? ' applyNumberFormat="1"' : ''}${o.f ? ' applyFont="1"' : ''}${o.fi ? ' applyFill="1"' : ''}${o.bo ? ' applyBorder="1"' : ''}` +
      (attrs ? ` applyAlignment="1"><alignment ${attrs}/></xf>` : '/>'));
    S[nombre] = xfs.length - 1;
  }
  (function definirEstilos(){
    const fNormal = font({}), fTitulo = font({b:1, sz:18, c:C.blanco}), fSub = font({sz:10, c:C.subt}),
      fTh = font({b:1, sz:10, c:C.blanco}), fBold = font({b:1}), fLabel = font({sz:9, c:C.gris}),
      fKpi = font({b:1, sz:15}), fSeccion = font({b:1, sz:12, c:C.mentaOsc}), fVerde = font({c:C.mentaOsc}),
      fRojo = font({c:C.rojo}), fNota = font({i:1, sz:9, c:C.gris}), fMarca = font({b:1, sz:10, c:C.menta});
    void fNormal;
    const fiInk = fill(C.ink), fiMenta = fill(C.mentaOsc), fiPapel = fill(C.papel), fiSuave = fill(C.mentaSuave);
    const bLinea = border({bottom:['thin', C.linea]}), bTotal = border({top:['medium', C.mentaOsc], bottom:['thin', C.linea]}),
      bKpi = border({left:['thick', C.menta]}), bSeccion = border({bottom:['thin', C.menta]});
    const izq = {vertical:'center', horizontal:'left', indent:1}, der = {vertical:'center', horizontal:'right'}, cen = {vertical:'center'};
    estilo('base', {});
    estilo('titulo', {f:fTitulo, fi:fiInk, al:izq});
    estilo('sub', {f:fSub, fi:fiInk, al:izq});
    estilo('marca', {f:fMarca, fi:fiInk, al:{vertical:'center', horizontal:'right'}});
    estilo('banda', {fi:fiInk});
    estilo('seccion', {f:fSeccion, bo:bSeccion, al:cen});
    estilo('th', {f:fTh, fi:fiMenta, al:{vertical:'center', horizontal:'left', indent:1}});
    estilo('thDer', {f:fTh, fi:fiMenta, al:der});
    estilo('td', {bo:bLinea, al:izq});
    estilo('tdBold', {f:fBold, bo:bLinea, al:izq});
    estilo('tdDinero', {nf:FMT.dineroGuion, bo:bLinea, al:der});
    estilo('tdPct', {nf:FMT.pct, bo:bLinea, al:der});
    estilo('tdFecha', {nf:FMT.fecha, bo:bLinea, al:izq});
    estilo('tdFechaHora', {nf:FMT.fechaHora, bo:bLinea, al:izq});
    estilo('tdVerde', {f:fVerde, nf:FMT.dineroGuion, bo:bLinea, al:der});
    estilo('tdRojo', {f:fRojo, nf:FMT.dineroGuion, bo:bLinea, al:der});
    estilo('tdEntero', {nf:FMT.entero, bo:bLinea, al:der});
    estilo('totLabel', {f:fBold, fi:fiSuave, bo:bTotal, al:izq});
    estilo('totDinero', {f:fBold, fi:fiSuave, bo:bTotal, nf:FMT.dinero, al:der});
    estilo('totPct', {f:fBold, fi:fiSuave, bo:bTotal, nf:FMT.pct, al:der});
    estilo('totEntero', {f:fBold, fi:fiSuave, bo:bTotal, nf:FMT.entero, al:der});
    estilo('totVacio', {fi:fiSuave, bo:bTotal});
    estilo('kpiLabel', {f:fLabel, fi:fiPapel, bo:bKpi, al:{vertical:'bottom', horizontal:'left', indent:1}});
    estilo('kpiDinero', {f:fKpi, fi:fiPapel, bo:bKpi, nf:FMT.dinero, al:{vertical:'top', horizontal:'left', indent:1}});
    estilo('kpiPct', {f:fKpi, fi:fiPapel, bo:bKpi, nf:FMT.pct, al:{vertical:'top', horizontal:'left', indent:1}});
    estilo('kpiEntero', {f:fKpi, fi:fiPapel, bo:bKpi, nf:FMT.entero, al:{vertical:'top', horizontal:'left', indent:1}});
    estilo('kpiFondo', {fi:fiPapel});
    estilo('nota', {f:fNota, al:{vertical:'top', horizontal:'left', wrapText:1}});
  })();
  function stylesXml(){
    const nf = [
      [FMT.dinero, '"$ "#,##0.00;[Red]\\-"$ "#,##0.00'],
      [FMT.dineroGuion, '"$ "#,##0.00;[Red]\\-"$ "#,##0.00;"–"'],
      [FMT.pct, '0.0%'],
      [FMT.fecha, 'dd/mm/yyyy'],
      [FMT.fechaHora, 'dd/mm/yyyy hh:mm'],
      [FMT.entero, '#,##0']
    ];
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      `<numFmts count="${nf.length}">${nf.map(([id, c])=>`<numFmt numFmtId="${id}" formatCode="${xml(c)}"/>`).join('')}</numFmts>` +
      `<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
      `<fills count="${fills.length}">${fills.join('')}</fills>` +
      `<borders count="${borders.length}">${borders.join('')}</borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';
  }

  // ---------- Hojas ----------
  function Hoja(nombre){
    this.nombre = nombre; this.filas = {}; this.altos = {}; this.anchos = []; this.merges = [];
    this.barras = []; this.filtro = ''; this.congelar = 0; this.graficos = [];
  }
  Hoja.prototype.set = function(r, c, v, st){
    (this.filas[r] = this.filas[r] || {})[c] = { v, s: S[st || 'base'] };
    return this;
  };
  Hoja.prototype.fila = function(r, c, valores, estilos){
    valores.forEach((v, i)=> this.set(r, c + i, v, Array.isArray(estilos) ? estilos[i] : estilos));
  };
  Hoja.prototype.rango = function(r1, c1, r2_, c2, st){
    for(let r = r1; r <= r2_; r++) for(let c = c1; c <= c2; c++) this.set(r, c, null, st);
  };
  Hoja.prototype.unir = function(r1, c1, r2_, c2){ this.merges.push(ref(r1, c1) + ':' + ref(r2_, c2)); };
  Hoja.prototype.xml = function(relDibujo){
    const filas = Object.keys(this.filas).map(Number).sort((a, b)=>a - b);
    let maxC = 1;
    const cuerpo = filas.map(r=>{
      const celdas = this.filas[r];
      const cols = Object.keys(celdas).map(Number).sort((a, b)=>a - b);
      maxC = Math.max(maxC, cols[cols.length - 1] || 1);
      const alto = this.altos[r] ? ` ht="${this.altos[r]}" customHeight="1"` : '';
      return `<row r="${r}"${alto}>` + cols.map(c=>{
        const { v, s } = celdas[c];
        const at = `r="${ref(r, c)}" s="${s}"`;
        if(v === null || v === undefined || v === '') return `<c ${at}/>`;
        if(v instanceof Date) return `<c ${at}><v>${serial(v)}</v></c>`;
        if(typeof v === 'number') return Number.isFinite(v) ? `<c ${at}><v>${v}</v></c>` : `<c ${at}/>`;
        return `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
      }).join('') + '</row>';
    }).join('');
    const maxR = filas[filas.length - 1] || 1;
    const vista = this.congelar
      ? `<sheetView workbookViewId="0" showGridLines="0"${this.activa ? ' tabSelected="1"' : ''}><pane ySplit="${this.congelar}" topLeftCell="A${this.congelar + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${this.congelar + 1}" sqref="A${this.congelar + 1}"/></sheetView>`
      : `<sheetView workbookViewId="0" showGridLines="0"${this.activa ? ' tabSelected="1"' : ''}/>`;
    const cols = this.anchos.length ? '<cols>' + this.anchos.map((w, i)=>`<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>' : '';
    const barras = this.barras.map((b, i)=>`<conditionalFormatting sqref="${b.sqref}"><cfRule type="dataBar" priority="${i + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF${b.color || C.menta}"/></dataBar></cfRule></conditionalFormatting>`).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      `<dimension ref="A1:${ref(maxR, maxC)}"/>` +
      `<sheetViews>${vista}</sheetViews>` +
      '<sheetFormatPr defaultRowHeight="18" customHeight="1"/>' + cols +
      `<sheetData>${cuerpo}</sheetData>` +
      (this.filtro ? `<autoFilter ref="${this.filtro}"/>` : '') +
      (this.merges.length ? `<mergeCells count="${this.merges.length}">${this.merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '') +
      barras +
      '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
      '<pageSetup paperSize="1" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
      (relDibujo ? `<drawing r:id="${relDibujo}"/>` : '') +
      '</worksheet>';
  };
  // Encabezado oscuro con el título del reporte (filas 1 y 2).
  function encabezado(h, titulo, sub, ultimaCol){
    h.rango(1, 1, 2, ultimaCol, 'banda');
    h.set(1, 1, titulo, 'titulo'); h.set(2, 1, sub, 'sub');
    h.set(1, ultimaCol, 'RECKLY', 'marca');
    h.unir(1, 1, 1, ultimaCol - 1); h.unir(2, 1, 2, ultimaCol);
    h.altos[1] = 34; h.altos[2] = 20; h.altos[3] = 10;
  }

  // ---------- Gráficos nativos de Excel ----------
  const NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart', NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  function txt(sz, color, b){ return `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"${b ? ' b="1"' : ''}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="es-CO"/></a:p></c:txPr>`; }
  function tituloGrafico(t){
    return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"><a:solidFill><a:srgbClr val="${C.ink}"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="es-CO" sz="1200" b="1"><a:solidFill><a:srgbClr val="${C.ink}"/></a:solidFill></a:rPr><a:t>${xml(t)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`;
  }
  function catCache(f, etiquetas){
    return `<c:cat><c:strRef><c:f>${xml(f)}</c:f><c:strCache><c:ptCount val="${etiquetas.length}"/>${etiquetas.map((e, i)=>`<c:pt idx="${i}"><c:v>${xml(e)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`;
  }
  function valCache(f, valores){
    return `<c:val><c:numRef><c:f>${xml(f)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${valores.length}"/>${valores.map((v, i)=>`<c:pt idx="${i}"><c:v>${r2(v)}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val>`;
  }
  const solido = rgb => `<c:spPr><a:solidFill><a:srgbClr val="${rgb}"/></a:solidFill></c:spPr>`;
  function ejes(idCat, idVal, cruceValMax, posCat){
    return `<c:catAx><c:axId val="${idCat}"/><c:scaling><c:orientation val="${cruceValMax ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${posCat}"/>` +
      `<c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>` +
      `<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="${C.linea}"/></a:solidFill></a:ln></c:spPr>${txt(900, C.inkSoft)}` +
      `<c:crossAx val="${idVal}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>` +
      `<c:valAx><c:axId val="${idVal}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${posCat === 'l' ? 'b' : 'l'}"/>` +
      `<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="${C.linea}"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>` +
      `<c:numFmt formatCode="&quot;$&quot;#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>` +
      `<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txt(800, C.gris)}<c:crossAx val="${idCat}"/><c:crosses val="${cruceValMax ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`;
  }
  function envolver(cuerpo, leyenda){
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      `<c:chartSpace xmlns:c="${NS_C}" xmlns:a="${NS_A}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      '<c:roundedCorners val="0"/><c:chart>' + cuerpo +
      (leyenda ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${txt(900, C.inkSoft)}</c:legend>` : '') +
      '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
      `<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="${C.linea}"/></a:solidFill></a:ln></c:spPr>` +
      txt(900, C.inkSoft) + '</c:chartSpace>';
  }
  // Barras horizontales, un color por categoría.
  function graficoBarras(g){
    const puntos = g.colores.map((rgb, i)=>`<c:dPt><c:idx val="${i}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/>${solido(rgb)}</c:dPt>`).join('');
    return envolver(tituloGrafico(g.titulo) +
      '<c:plotArea><c:layout/><c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>' +
      `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${xml(g.serie)}</c:v></c:tx>${solido(C.mentaOsc)}<c:invertIfNegative val="0"/>${puntos}` +
      catCache(g.fCat, g.etiquetas) + valCache(g.fVal, g.valores) + '</c:ser>' +
      '<c:gapWidth val="55"/><c:axId val="5001"/><c:axId val="5002"/></c:barChart>' + ejes(5001, 5002, true, 'l') + '</c:plotArea>', false);
  }
  // Columnas agrupadas (ingresos vs. egresos por cuenta).
  function graficoColumnas(g){
    const series = g.series.map((s, i)=>`<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${xml(s.nombre)}</c:v></c:tx>${solido(s.color)}<c:invertIfNegative val="0"/>` +
      catCache(g.fCat, g.etiquetas) + valCache(s.f, s.valores) + '</c:ser>').join('');
    return envolver(tituloGrafico(g.titulo) +
      '<c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + series +
      '<c:gapWidth val="80"/><c:overlap val="-10"/><c:axId val="6001"/><c:axId val="6002"/></c:barChart>' + ejes(6001, 6002, false, 'b') + '</c:plotArea>', true);
  }
  // Línea del saldo total día a día.
  function graficoLinea(g){
    return envolver(tituloGrafico(g.titulo) +
      '<c:plotArea><c:layout/><c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' +
      `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${xml(g.serie)}</c:v></c:tx>` +
      `<c:spPr><a:ln w="28575" cap="rnd"><a:solidFill><a:srgbClr val="${C.mentaOsc}"/></a:solidFill><a:round/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker>` +
      catCache(g.fCat, g.etiquetas) + valCache(g.fVal, g.valores) + '<c:smooth val="0"/></c:ser>' +
      '<c:marker val="1"/><c:axId val="7001"/><c:axId val="7002"/></c:lineChart>' + ejes(7001, 7002, false, 'b') + '</c:plotArea>', false);
  }
  function dibujoXml(anclas){
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${NS_A}">` +
      anclas.map((an, i)=>`<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${an.c1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${an.r1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
        `<xdr:to><xdr:col>${an.c2}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${an.r2}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>` +
        `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Gráfico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>` +
        '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
        `<c:chart xmlns:c="${NS_C}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${i + 1}"/>` +
        '</a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>').join('') +
      '</xdr:wsDr>';
  }

  // ---------- ZIP (sin compresión) ----------
  const CRC = (()=>{ const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b){ let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(archivos){
    const ahora = new Date();
    const hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
    const fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
    const partes = [], central = [];
    let offset = 0;
    archivos.forEach(({ nombre, datos })=>{
      const n = enc.encode(nombre), d = typeof datos === 'string' ? enc.encode(datos) : datos, crc = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, hora, true); h.setUint16(12, fecha, true); h.setUint32(14, crc, true);
      h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true); h.setUint16(28, 0, true);
      partes.push(new Uint8Array(h.buffer), n, d);
      const ce = new DataView(new ArrayBuffer(46));
      ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint16(8, 0x0800, true);
      ce.setUint16(10, 0, true); ce.setUint16(12, hora, true); ce.setUint16(14, fecha, true); ce.setUint32(16, crc, true);
      ce.setUint32(20, d.length, true); ce.setUint32(24, d.length, true); ce.setUint16(28, n.length, true);
      ce.setUint32(42, offset, true);
      central.push(new Uint8Array(ce.buffer), n);
      offset += 30 + n.length + d.length;
    });
    const tamCentral = central.reduce((a, b)=>a + b.length, 0);
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true); fin.setUint32(16, offset, true);
    const todo = partes.concat(central, [new Uint8Array(fin.buffer)]);
    const out = new Uint8Array(todo.reduce((a, b)=>a + b.length, 0));
    let p = 0; todo.forEach(b=>{ out.set(b, p); p += b.length; });
    return out;
  }

  // ---------- Construcción del reporte ----------
  // info: { periodoTexto, generado (Date), cuentas, movimientos, tarjetas, movimientosTC, diario, categoriasColor }
  function construir(info){
    const sub = `Periodo: ${info.periodoTexto}   ·   Generado el ${info.generadoTexto}`;
    const movs = info.movimientos;
    const ingresos = movs.filter(m=>m.tipo === 'Ingreso'), egresos = movs.filter(m=>m.tipo === 'Egreso');
    const suma = (arr, f) => r2(arr.reduce((a, x)=>a + (f ? f(x) : x.monto), 0));
    const totIng = suma(ingresos), totEgr = suma(egresos);
    const cuentas = info.cuentas;
    const saldoIni = suma(cuentas, c=>c.inicial), saldoFin = suma(cuentas, c=>c.final);
    const rend = suma(cuentas, c=>c.rendimientos), ajustes = suma(cuentas, c=>c.ajustes);
    const tasaAhorro = totIng > 0 ? (totIng - totEgr) / totIng : 0;
    const colorCat = info.categoriasColor || {};

    function agrupar(lista){
      const g = {};
      lista.forEach(m=>{
        const k = m.categoria || 'Sin categoría';
        const x = g[k] = g[k] || { nombre:k, total:0, n:0, mayor:0 };
        x.total += m.monto; x.n++; x.mayor = Math.max(x.mayor, m.monto);
      });
      return Object.values(g).map(x=>Object.assign(x, { total:r2(x.total) })).sort((a, b)=>b.total - a.total);
    }
    const catEgr = agrupar(egresos), catIng = agrupar(ingresos);

    const hojas = [];
    // ===== Hoja 1: Resumen =====
    const R = new Hoja('Resumen'); R.activa = true; hojas.push(R);
    R.anchos = [26, 17, 17, 17, 17, 17, 18, 14];
    encabezado(R, 'Reporte mensual', sub, 8);
    R.set(4, 1, 'Indicadores del periodo', 'seccion'); R.rango(4, 2, 4, 8, 'seccion'); R.altos[4] = 24;
    const kpis = [
      ['Saldo inicial', saldoIni, 'kpiDinero'], ['Ingresos', totIng, 'kpiDinero'], ['Egresos', totEgr, 'kpiDinero'], ['Saldo final', saldoFin, 'kpiDinero'],
      ['Flujo neto (ingresos − egresos)', r2(totIng - totEgr), 'kpiDinero'], ['Rendimientos', rend, 'kpiDinero'], ['Tasa de ahorro', tasaAhorro, 'kpiPct'], ['Movimientos registrados', movs.length, 'kpiEntero']
    ];
    // Tarjetas de indicadores: 4 por fila, cada una de 2 columnas.
    kpis.forEach(([label, valor, st], i)=>{
      const fila = i < 4 ? 6 : 9, col = 1 + (i % 4) * 2;
      R.set(fila, col, label, 'kpiLabel'); R.set(fila, col + 1, null, 'kpiFondo');
      R.set(fila + 1, col, valor, st); R.set(fila + 1, col + 1, null, 'kpiFondo');
      R.unir(fila, col, fila, col + 1); R.unir(fila + 1, col, fila + 1, col + 1);
    });
    R.altos[5] = 6; R.altos[6] = 20; R.altos[7] = 28; R.altos[8] = 8; R.altos[9] = 20; R.altos[10] = 28;
    if(ajustes !== 0) R.set(11, 1, `Incluye ajustes manuales de saldo por ${ajustes > 0 ? '+' : '−'}$ ${Math.abs(ajustes).toLocaleString('es-CO', {minimumFractionDigits:2})} hechos al editar cuentas.`, 'nota');
    if(ajustes !== 0) R.unir(11, 1, 11, 8);

    let f = 13;
    R.set(f, 1, 'Estado de cuentas', 'seccion'); R.rango(f, 2, f, 8, 'seccion'); R.altos[f] = 24; f++;
    R.fila(f, 1, ['Cuenta', 'Saldo inicial', 'Ingresos', 'Egresos', 'Rendimientos', 'Ajustes', 'Saldo final', 'Variación'], ['th', 'thDer', 'thDer', 'thDer', 'thDer', 'thDer', 'thDer', 'thDer']);
    R.altos[f] = 22; const filaThCuentas = f; f++;
    cuentas.forEach(c=>{
      const variacion = c.inicial !== 0 ? (c.final - c.inicial) / Math.abs(c.inicial) : 0;
      R.fila(f, 1, [c.nombre + (c.incluida ? '' : '  (fuera del total)'), c.inicial, c.ingresos, c.egresos, c.rendimientos, c.ajustes, c.final, variacion],
        ['tdBold', 'tdDinero', 'tdVerde', 'tdRojo', 'tdVerde', 'tdDinero', 'tdDinero', 'tdPct']);
      f++;
    });
    if(!cuentas.length){ R.set(f, 1, 'No hay cuentas registradas.', 'nota'); f++; }
    const varTot = saldoIni !== 0 ? (saldoFin - saldoIni) / Math.abs(saldoIni) : 0;
    R.fila(f, 1, ['Total', saldoIni, suma(cuentas, c=>c.ingresos), suma(cuentas, c=>c.egresos), rend, ajustes, saldoFin, varTot],
      ['totLabel', 'totDinero', 'totDinero', 'totDinero', 'totDinero', 'totDinero', 'totDinero', 'totPct']);
    const filaTotCuentas = f;
    f += 2;

    // Egresos por categoría (resumen) con barra de datos.
    R.set(f, 1, 'Egresos por categoría', 'seccion'); R.rango(f, 2, f, 8, 'seccion'); R.altos[f] = 24; f++;
    R.fila(f, 1, ['Categoría', 'Total', 'Participación', 'Nº'], ['th', 'thDer', 'thDer', 'thDer']); R.altos[f] = 22; f++;
    const iniCatE = f;
    catEgr.forEach(x=>{ R.fila(f, 1, [x.nombre, x.total, totEgr ? x.total / totEgr : 0, x.n], ['td', 'tdDinero', 'tdPct', 'tdEntero']); f++; });
    if(!catEgr.length){ R.set(f, 1, 'Sin egresos en el periodo.', 'nota'); f++; }
    else R.barras.push({ sqref: `C${iniCatE}:C${f - 1}`, color: C.menta });
    const finCatE = f - 1;
    R.fila(f, 1, ['Total egresos', totEgr, totEgr ? 1 : 0, egresos.length], ['totLabel', 'totDinero', 'totPct', 'totEntero']); f += 2;

    R.set(f, 1, 'Ingresos por categoría', 'seccion'); R.rango(f, 2, f, 8, 'seccion'); R.altos[f] = 24; f++;
    R.fila(f, 1, ['Categoría', 'Total', 'Participación', 'Nº'], ['th', 'thDer', 'thDer', 'thDer']); R.altos[f] = 22; f++;
    const iniCatI = f;
    catIng.forEach(x=>{ R.fila(f, 1, [x.nombre, x.total, totIng ? x.total / totIng : 0, x.n], ['td', 'tdDinero', 'tdPct', 'tdEntero']); f++; });
    if(!catIng.length){ R.set(f, 1, 'Sin ingresos en el periodo.', 'nota'); f++; }
    else R.barras.push({ sqref: `C${iniCatI}:C${f - 1}`, color: '4F7CFF' });
    R.fila(f, 1, ['Total ingresos', totIng, totIng ? 1 : 0, ingresos.length], ['totLabel', 'totDinero', 'totPct', 'totEntero']); f += 2;
    R.set(f, 1, 'Los rendimientos de las cuentas se suman al saldo cada día y no se cuentan como ingresos registrados. Los pagos de tarjeta de crédito aparecen como egresos de la cuenta desde la que se pagaron.', 'nota');
    R.unir(f, 1, f, 8); R.altos[f] = 30;

    // ===== Hoja 2: Gráficos =====
    const G = new Hoja('Gráficos'); hojas.push(G);
    G.anchos = [3, 14, 14, 14, 14, 14, 14, 3, 14, 14, 14, 14, 14, 14];
    encabezado(G, 'Gráficos del periodo', sub, 14);
    const qR = "'Resumen'";
    const graficos = [];
    if(catEgr.length){
      graficos.push({ tipo:'barras', ancla:{ c1:1, r1:4, c2:7, r2:24 }, xml: graficoBarras({
        titulo:'Egresos por categoría', serie:'Egresos', etiquetas: catEgr.map(x=>x.nombre), valores: catEgr.map(x=>x.total),
        colores: catEgr.map(x=>(colorCat[x.nombre] || C.mentaOsc).replace('#', '').toUpperCase()),
        fCat: `${qR}!$A$${iniCatE}:$A$${finCatE}`, fVal: `${qR}!$B$${iniCatE}:$B$${finCatE}` }) });
    }
    if(cuentas.length){
      const a = filaThCuentas + 1, b = filaTotCuentas - 1;
      graficos.push({ tipo:'columnas', ancla:{ c1:8, r1:4, c2:14, r2:24 }, xml: graficoColumnas({
        titulo:'Ingresos y egresos por cuenta', etiquetas: cuentas.map(c=>c.nombre), fCat: `${qR}!$A$${a}:$A$${b}`,
        series:[ { nombre:'Ingresos', color:C.mentaOsc, valores: cuentas.map(c=>c.ingresos), f:`${qR}!$C$${a}:$C$${b}` },
                 { nombre:'Egresos', color:'F87171', valores: cuentas.map(c=>c.egresos), f:`${qR}!$D$${a}:$D$${b}` } ] }) });
    }

    // ===== Hoja 3: Flujo diario =====
    const D = new Hoja('Flujo diario'); hojas.push(D);
    D.anchos = [16, 17, 17, 17, 19];
    encabezado(D, 'Flujo diario', sub, 5);
    D.fila(4, 1, ['Fecha', 'Ingresos', 'Egresos', 'Neto del día', 'Saldo total al cierre'], ['th', 'thDer', 'thDer', 'thDer', 'thDer']); D.altos[4] = 22; D.congelar = 4;
    let fd = 5;
    info.diario.forEach(d=>{
      D.fila(fd, 1, [d.fecha, d.ingresos, d.egresos, r2(d.ingresos - d.egresos), d.saldo], ['tdFecha', 'tdVerde', 'tdRojo', 'tdDinero', 'tdDinero']); fd++;
    });
    D.fila(fd, 1, ['Total', suma(info.diario, d=>d.ingresos), suma(info.diario, d=>d.egresos), r2(suma(info.diario, d=>d.ingresos) - suma(info.diario, d=>d.egresos)), saldoFin],
      ['totLabel', 'totDinero', 'totDinero', 'totDinero', 'totDinero']);
    if(info.diario.length){
      const qD = "'Flujo diario'";
      graficos.push({ tipo:'linea', ancla:{ c1:1, r1:25, c2:14, r2:44 }, xml: graficoLinea({
        titulo:'Saldo total al cierre de cada día', serie:'Saldo total',
        etiquetas: info.diario.map(d=>d.etiqueta), valores: info.diario.map(d=>d.saldo),
        fCat: `${qD}!$A$5:$A$${fd - 1}`, fVal: `${qD}!$E$5:$E$${fd - 1}` }) });
    }
    G.graficos = graficos;
    if(!graficos.length){ G.set(5, 2, 'No hay datos suficientes para graficar en este periodo.', 'nota'); G.unir(5, 2, 5, 10); }

    // ===== Hoja 4: Movimientos =====
    const M = new Hoja('Movimientos'); hojas.push(M);
    M.anchos = [17, 10, 20, 18, 40, 16, 16];
    encabezado(M, 'Movimientos del periodo', sub, 7);
    M.fila(4, 1, ['Fecha', 'Tipo', 'Cuenta', 'Categoría', 'Descripción', 'Ingreso', 'Egreso'], ['th', 'th', 'th', 'th', 'th', 'thDer', 'thDer']); M.altos[4] = 22; M.congelar = 4;
    let fm = 5;
    movs.forEach(m=>{
      M.fila(fm, 1, [m.fecha, m.tipo, m.cuenta, m.categoria || 'Sin categoría', m.descripcion || '', m.tipo === 'Ingreso' ? m.monto : null, m.tipo === 'Egreso' ? m.monto : null],
        ['tdFechaHora', 'td', 'td', 'td', 'td', 'tdVerde', 'tdRojo']); fm++;
    });
    if(movs.length) M.filtro = `A4:G${fm - 1}`;
    else { M.set(fm, 1, 'No hay movimientos en este periodo.', 'nota'); fm++; }
    M.fila(fm, 1, ['Total', '', '', '', `${movs.length} movimientos`, totIng, totEgr], ['totLabel', 'totVacio', 'totVacio', 'totVacio', 'totLabel', 'totDinero', 'totDinero']);

    // ===== Hoja 5: Categorías =====
    const K = new Hoja('Categorías'); hojas.push(K);
    K.anchos = [24, 17, 14, 10, 17, 17];
    encabezado(K, 'Análisis por categoría', sub, 6);
    let fk = 4;
    [['Egresos', catEgr, totEgr, C.menta], ['Ingresos', catIng, totIng, '4F7CFF']].forEach(([titulo, lista, total, color])=>{
      K.set(fk, 1, titulo, 'seccion'); K.rango(fk, 2, fk, 6, 'seccion'); K.altos[fk] = 24; fk++;
      K.fila(fk, 1, ['Categoría', 'Total', 'Participación', 'Nº', 'Promedio', 'Mayor movimiento'], ['th', 'thDer', 'thDer', 'thDer', 'thDer', 'thDer']); K.altos[fk] = 22; fk++;
      const ini = fk;
      lista.forEach(x=>{ K.fila(fk, 1, [x.nombre, x.total, total ? x.total / total : 0, x.n, r2(x.total / x.n), x.mayor], ['td', 'tdDinero', 'tdPct', 'tdEntero', 'tdDinero', 'tdDinero']); fk++; });
      if(lista.length) K.barras.push({ sqref: `C${ini}:C${fk - 1}`, color });
      else { K.set(fk, 1, `Sin ${titulo.toLowerCase()} en el periodo.`, 'nota'); fk++; }
      const n = lista.reduce((a, x)=>a + x.n, 0);
      K.fila(fk, 1, ['Total', total, total ? 1 : 0, n, n ? r2(total / n) : 0, lista.reduce((a, x)=>Math.max(a, x.mayor), 0)], ['totLabel', 'totDinero', 'totPct', 'totEntero', 'totDinero', 'totDinero']);
      fk += 2;
    });

    // ===== Hoja 6: Tarjetas (si hay) =====
    if(info.tarjetas && info.tarjetas.length){
      const T = new Hoja('Tarjetas'); hojas.push(T);
      T.anchos = [17, 22, 18, 40, 17, 17];
      encabezado(T, 'Tarjetas de crédito', sub, 6);
      T.set(4, 1, 'Estado de cupos', 'seccion'); T.rango(4, 2, 4, 6, 'seccion'); T.altos[4] = 24;
      T.fila(5, 1, ['Tarjeta', 'Cupo disponible inicial', 'Compras', 'Pagos', 'Cupo disponible final', 'Variación'], ['th', 'thDer', 'thDer', 'thDer', 'thDer', 'thDer']); T.altos[5] = 22;
      let ft = 6;
      info.tarjetas.forEach(t=>{
        T.fila(ft, 1, [t.nombre, t.inicial, t.compras, t.pagos, t.final, r2(t.final - t.inicial)], ['tdBold', 'tdDinero', 'tdRojo', 'tdVerde', 'tdDinero', 'tdDinero']); ft++;
      });
      T.fila(ft, 1, ['Total', suma(info.tarjetas, t=>t.inicial), suma(info.tarjetas, t=>t.compras), suma(info.tarjetas, t=>t.pagos), suma(info.tarjetas, t=>t.final), r2(suma(info.tarjetas, t=>t.final) - suma(info.tarjetas, t=>t.inicial))],
        ['totLabel', 'totDinero', 'totDinero', 'totDinero', 'totDinero', 'totDinero']);
      ft += 2;
      T.set(ft, 1, 'Movimientos de tarjetas', 'seccion'); T.rango(ft, 2, ft, 6, 'seccion'); T.altos[ft] = 24; ft++;
      T.fila(ft, 1, ['Fecha', 'Tarjeta', 'Categoría', 'Descripción', 'Compra', 'Pago'], ['th', 'th', 'th', 'th', 'thDer', 'thDer']); T.altos[ft] = 22; ft++;
      const mtc = info.movimientosTC || [];
      mtc.forEach(m=>{
        T.fila(ft, 1, [m.fecha, m.tarjeta, m.tipo === 'Compra' ? (m.categoria || 'Sin categoría') : 'Pago', m.descripcion || '', m.tipo === 'Compra' ? m.monto : null, m.tipo === 'Pago' ? m.monto : null],
          ['tdFechaHora', 'td', 'td', 'td', 'tdRojo', 'tdVerde']); ft++;
      });
      if(!mtc.length){ T.set(ft, 1, 'No hay movimientos de tarjetas en este periodo.', 'nota'); ft++; }
      T.fila(ft, 1, ['Total', '', '', `${mtc.length} movimientos`, suma(mtc.filter(m=>m.tipo === 'Compra')), suma(mtc.filter(m=>m.tipo === 'Pago'))],
        ['totLabel', 'totVacio', 'totVacio', 'totLabel', 'totDinero', 'totDinero']);
    }

    // ---------- Ensamble del paquete ----------
    const archivos = [];
    const tipos = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>', '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'];
    let nGrafico = 0;
    hojas.forEach((h, i)=>{
      const n = i + 1;
      tipos.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      let rel = '';
      if(h.graficos.length){
        rel = 'rId1';
        archivos.push({ nombre:`xl/worksheets/_rels/sheet${n}.xml.rels`, datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>` });
        archivos.push({ nombre:`xl/drawings/drawing${n}.xml`, datos: dibujoXml(h.graficos.map(g=>g.ancla)) });
        tipos.push(`<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
        const rels = h.graficos.map((g, j)=>{
          nGrafico++;
          archivos.push({ nombre:`xl/charts/chart${nGrafico}.xml`, datos: g.xml });
          tipos.push(`<Override PartName="/xl/charts/chart${nGrafico}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
          return `<Relationship Id="rId${j + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${nGrafico}.xml"/>`;
        }).join('');
        archivos.push({ nombre:`xl/drawings/_rels/drawing${n}.xml.rels`, datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '</Relationships>' });
      }
      archivos.push({ nombre:`xl/worksheets/sheet${n}.xml`, datos: h.xml(rel) });
    });
    const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    archivos.unshift(
      { nombre:'[Content_Types].xml', datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + tipos.join('') + '</Types>' },
      { nombre:'_rels/.rels', datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>' },
      { nombre:'docProps/core.xml', datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        `<dc:title>${xml('Reckly · Reporte mensual · ' + info.periodoTexto)}</dc:title><dc:creator>Reckly</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created></cp:coreProperties>` },
      { nombre:'docProps/app.xml', datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Reckly</Application></Properties>' },
      { nombre:'xl/workbook.xml', datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<bookViews><workbookView activeTab="0"/></bookViews><sheets>' + hojas.map((h, i)=>`<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets>' +
        (hojas.some(h=>h.filtro) ? '<definedNames>' + hojas.map((h, i)=>h.filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(h.nombre)}'!$${h.filtro.replace(/([A-Z]+)(\d+):([A-Z]+)(\d+)/, '$1$$$2:$$$3$$$4')}</definedName>` : '').join('') + '</definedNames>' : '') +
        '</workbook>' },
      { nombre:'xl/_rels/workbook.xml.rels', datos:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        hojas.map((h, i)=>`<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { nombre:'xl/styles.xml', datos: stylesXml() }
    );
    return zip(archivos);
  }

  window.RecklyReporte = Object.freeze({ construir });
})();
