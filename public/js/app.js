/* ═══════════════════════════════════════════════
   CLARO COLOMBIA v2.3 — app.js (fully hardened)
   Auth: server-side sessions via Bearer token
   Data: cache Map for safe onclick references
═══════════════════════════════════════════════ */
let CU=null, TOKEN=null, marcaActiva='', _subdataCtx={}, _busy=false;
const _cache=new Map(); // almacén para datos de onclick (evita JSON.stringify en HTML)
const esAdmin=()=>(CU?.rol||'').toLowerCase()==='administrador';
const $=id=>document.getElementById(id);
const fmt=n=>{try{return new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n||0);}catch(e){return '$0';}};
const esc=t=>String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function setBtn(id,l){const b=$(id);if(b){b.classList.toggle('loading',l);b.disabled=l;}}
function showStatus(id,m,t){const e=$(id);if(!e)return;e.style.display=m?'flex':'none';e.className=`status-box ${t}`;e.textContent=m;}
function showForm(id){$('form-login').style.display=id==='form-login'?'block':'none';$('form-register').style.display=id==='form-register'?'block':'none';}
function showScreen(id){['auth-screen','dash-screen','cliente-screen'].forEach(s=>{const e=$(s);if(e)e.classList.remove('active');});const t=$(id);if(t)t.classList.add('active');}
// Cache: guardar/recuperar datos por clave para evitar JSON.stringify en onclick
function cacheSet(prefix,id,data){_cache.set(prefix+'_'+id,data);}
function cacheGet(prefix,id){return _cache.get(prefix+'_'+id)||null;}
// Wrapper para fetch con token + manejo 401
async function api(url,opts={}){
    if(!opts.headers)opts.headers={};
    if(TOKEN)opts.headers['Authorization']='Bearer '+TOKEN;
    if(opts.body&&typeof opts.body==='string'&&!opts.headers['Content-Type'])opts.headers['Content-Type']='application/json';
    const res=await fetch(url,opts);
    if(res.status===401&&url!=='/api/login'){doLogout();throw new Error('Sesión expirada');}
    return res;
}
// Prevenir double-submit
function lock(){if(_busy)return false;_busy=true;return true;}
function unlock(){_busy=false;}
// Validaciones frontend
function validarEmail(e){return/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);}
// Persistencia de sesión (sessionStorage)
function guardarSesion(){try{sessionStorage.setItem('claro_cu',JSON.stringify(CU));sessionStorage.setItem('claro_tk',TOKEN||'');}catch(e){}}
function restaurarSesion(){try{const cu=sessionStorage.getItem('claro_cu'),tk=sessionStorage.getItem('claro_tk');if(cu&&tk){CU=JSON.parse(cu);TOKEN=tk;return true;}}catch(e){}return false;}
function limpiarSesion(){try{sessionStorage.removeItem('claro_cu');sessionStorage.removeItem('claro_tk');}catch(e){}}

/* ── AUTH ───────────────────────────────────── */
async function doLogin(){
    const email=$('l-email').value.trim(),password=$('l-pass').value;
    showStatus('login-status','','');
    if(!email||!password){showStatus('login-status','Completa todos los campos','error');return;}
    if(!validarEmail(email)){showStatus('login-status','Formato de correo inválido','error');return;}
    setBtn('btn-login',true);
    try{
        const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
        const d=await res.json();
        if(!d.ok){showStatus('login-status',d.error||'Credenciales incorrectas','error');return;}
        CU=d.user;
        TOKEN=d.token||null;
        guardarSesion();
        if((CU.rol||'').toLowerCase()==='cliente') cargarPantallaCliente();
        else cargarDashboard();
    }catch(e){showStatus('login-status','No se pudo conectar al servidor','error');
    }finally{setBtn('btn-login',false);}
}
async function doRegister(){
    const nombre=$('r-name').value.trim(),email=$('r-email').value.trim(),password=$('r-pass').value;
    showStatus('reg-status','','');
    if(!nombre||!email||!password){showStatus('reg-status','Completa todos los campos','error');return;}
    if(!validarEmail(email)){showStatus('reg-status','Formato de correo inválido','error');return;}
    if(password.length<4){showStatus('reg-status','La contraseña debe tener al menos 4 caracteres','error');return;}
    setBtn('btn-reg',true);
    try{
        const res=await fetch('/api/registro',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombre,email,password})});
        const d=await res.json();
        if(!d.ok){showStatus('reg-status',d.error,'error');return;}
        showStatus('reg-status','✓ Cuenta creada. Ya puedes iniciar sesión.','success');
        setTimeout(()=>showForm('form-login'),1500);
    }catch(e){showStatus('reg-status','Error de conexión','error');
    }finally{setBtn('btn-reg',false);}
}
function doLogout(){
    if(TOKEN)api('/api/logout',{method:'POST'}).catch(()=>{});
    CU=null;TOKEN=null;limpiarSesion();_cache.clear();
    showScreen('auth-screen');showForm('form-login');
    $('l-email').value='';$('l-pass').value='';showStatus('login-status','','');
}
document.addEventListener('DOMContentLoaded',()=>{
    ['l-email','l-pass'].forEach(id=>{const e=$(id);if(e)e.onkeydown=ev=>{if(ev.key==='Enter')doLogin();};});
    ['r-name','r-email','r-pass'].forEach(id=>{const e=$(id);if(e)e.onkeydown=ev=>{if(ev.key==='Enter')doRegister();};});
    // Restaurar sesión si existe (F5, refresh)
    if(restaurarSesion()&&CU&&TOKEN){
        const rol=(CU.rol||'').toLowerCase();
        if(rol==='cliente') cargarPantallaCliente();
        else cargarDashboard();
    }
});

/* ── DASHBOARD ─────────────────────────────── */
async function cargarDashboard(){
    const rol=(CU.rol||'').toLowerCase(),av=(CU.nombre||'?').charAt(0).toUpperCase();
    $('sb-av').textContent=av;$('sb-name').textContent=CU.nombre;$('top-av').textContent=av;$('top-name').textContent=CU.nombre;
    const rb=$('sb-role-badge');rb.textContent=rol;rb.className=`user-top-role ${rol==='administrador'?'admin':'vendedor'}`;

    // Sidebar: staff-access (admin+vendedor), only-admin (admin)
    document.querySelectorAll('.staff-access, .nav-role-section').forEach(el=>el.style.display='flex');
    document.querySelectorAll('.only-admin').forEach(el=>el.style.display=rol==='administrador'?'flex':'none');

    // Role-specific elements
    document.querySelectorAll('.only-admin-el').forEach(el=>el.style.display=rol==='administrador'?'':'none');
    document.querySelectorAll('.only-vendedor-el').forEach(el=>el.style.display=rol==='vendedor'?'':'none');

    $('topbar-title').textContent=rol==='administrador'?'Panel Administrador':'Panel Vendedor';
    $('welcome-title').textContent=`Bienvenido, ${CU.nombre} 👋`;
    $('pill-name').textContent=CU.nombre;$('pill-role').textContent='Rol: '+rol;

    if(rol==='administrador'){
        $('welcome-sub').textContent='Gestiona ventas, productos, empleados, sedes e informes.';
        $('ventas-subtitulo').textContent='Historial completo de ventas por sede y vendedor.';
        $('productos-subtitulo').textContent='Gestión completa: agregar, editar, suspender y eliminar.';
    }else{
        $('welcome-sub').textContent='Consulta ventas, registra nuevas ventas y revisa productos.';
        $('ventas-subtitulo').textContent='Tus ventas registradas. Puedes buscar y crear nuevas.';
        $('productos-subtitulo').textContent='Consulta el catálogo de productos disponibles.';
    }

    renderModuleCards(rol);
    await cargarSedesSelect();
    if(rol==='administrador') await cargarVendedoresSelect();

    document.querySelectorAll('.nav-item').forEach(item=>{
        item.onclick=e=>{e.preventDefault();navTo(item.getAttribute('data-page'));};
    });
    showScreen('dash-screen');navTo('home');
}

function renderModuleCards(rol){
    const cards=[];
    // Both roles
    cards.push({page:'ventas',icon:'red',accent:'red',titulo:'Ventas',
        desc:rol==='administrador'?'Historial completo de ventas por sede y vendedor.':'Consulta y registra ventas.',
        badge:rol==='administrador'?'Admin + Vendedor':'Vendedor'});
    cards.push({page:'productos',icon:'blue',accent:'blue',titulo:'Productos',
        desc:rol==='administrador'?'Gestión completa de celulares y dispositivos.':'Consulta el catálogo de productos.',
        badge:rol==='administrador'?'Admin + Vendedor':'Vendedor'});
    // Admin only
    if(rol==='administrador'){
        cards.push({page:'empleados',icon:'red',accent:'red',titulo:'Empleados',desc:'Gestión de personal y datos asociados.',badge:'Solo Admin'});
        cards.push({page:'sedes',icon:'green',accent:'green',titulo:'Sedes',desc:'Puntos de venta y asignación de personal.',badge:'Solo Admin'});
        cards.push({page:'informes',icon:'amber',accent:'amber',titulo:'Informes',desc:'Gráficos de ventas por período y vendedor.',badge:'Solo Admin'});
    }
    $('modules-title-text').textContent='Módulos disponibles';
    $('modules-grid').innerHTML=cards.map(c=>`
        <div class="module-card ${c.accent}-accent" onclick="navTo('${c.page}')">
            <div class="module-icon ${c.icon}">${iconFor(c.page)}</div>
            <div class="module-info"><div style="margin-bottom:6px"><span class="role-badge ${c.badge.includes('Solo')?'admin':'staff'}">${c.badge}</span></div><h3>${c.titulo}</h3><p>${c.desc}</p></div>
            <div class="module-arrow"><span>Abrir</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px"><path d="M5 12h14M12 5l7 7-7 7"/></svg></div>
        </div>`).join('');
}

function iconFor(p){const i={ventas:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',productos:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/></svg>',empleados:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>',sedes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>',informes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>'};return i[p]||'';}

function navTo(p){
    document.querySelectorAll('.page-section').forEach(s=>s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    const sec=$('page-'+p);if(sec)sec.classList.add('active');
    const nav=document.querySelector(`.nav-item[data-page="${p}"]`);if(nav)nav.classList.add('active');
    if(p==='ventas')cargarVentas();
    if(p==='productos')cargarProductosAdmin();
    if(p==='empleados')cargarEmpleados();
    if(p==='sedes')cargarSedes();
    if(p==='informes')cargarInformes();
}

/* ── CARGAR SELECTS GLOBALES ───────────────── */
async function cargarSedesSelect(){
    try{
        const d=await(await api('/api/sedes/lista')).json();
        if(!d.ok)return;
        const opts=d.data.map(s=>`<option value="${s.id}">${esc(s.nombre)} — ${esc(s.ciudad)}</option>`).join('');
        // Ventas filter
        const sel=$('filtro-sede-ventas');
        sel.innerHTML='<option value="">Todas las sedes</option>'+opts;
        // New venta modal
        const nvs=$('nv-sede');
        if(nvs) nvs.innerHTML='<option value="">— Selecciona sede —</option>'+opts;
    }catch(e){console.error('Error cargando sedes:',e);}
}

async function cargarVendedoresSelect(){
    try{
        const d=await(await api('/api/informes/vendedores')).json();
        if(!d.ok)return;
        const opts=d.data.map(v=>`<option value="${v.id}">${esc(v.nombre)}</option>`).join('');
        const fvv=$('filtro-vendedor-ventas');
        if(fvv) fvv.innerHTML='<option value="">Todos los vendedores</option>'+opts;
        const iv=$('inf-vendedor');
        if(iv) iv.innerHTML='<option value="">Todos los vendedores</option>'+opts;
    }catch(e){}
}

/* ═══════════════════════════════════════════════
   VENTAS
═══════════════════════════════════════════════ */
async function cargarVentas(){
    const tbody=$('tbody-ventas'),badge=$('badge-ventas');
    tbody.innerHTML='<tr><td colspan="11" class="td-empty">Cargando...</td></tr>';
    try{
        const search=($('search-ventas')||{}).value||'';
        const id_sede=($('filtro-sede-ventas')||{}).value||'';
        let id_vendedor='';
        if(esAdmin()){
            id_vendedor=($('filtro-vendedor-ventas')||{}).value||'';
        }else{
            // Vendedor: si tiene check "mis ventas", filtrar por su ID
            const chk=$('chk-mis-ventas');
            if(chk&&chk.checked) id_vendedor=CU.id;
        }
        let url='/api/ventas?';
        if(id_sede)url+=`id_sede=${id_sede}&`;
        if(id_vendedor)url+=`id_vendedor=${id_vendedor}&`;
        if(search)url+=`search=${encodeURIComponent(search)}`;
        const d=await(await api(url)).json();
        const v=d.ok?d.data:[];
        badge.textContent=v.length+' ventas';
        if(!v.length){tbody.innerHTML='<tr><td colspan="11" class="td-empty">No hay ventas</td></tr>';return;}
        tbody.innerHTML=v.map((r,i)=>`<tr>
            <td>${i+1}</td><td><strong>${esc(r.producto)}</strong></td><td>${esc(r.marca||'—')}</td>
            <td>${r.cantidad}</td><td>${fmt(r.precio_unitario)}</td><td><strong>${fmt(r.total)}</strong></td>
            <td>${esc(r.cliente||'—')}</td><td>${esc(r.vendedor)}</td><td>${esc(r.sede)}</td>
            <td>${esc((r.fecha||'').substring(0,10))}</td>
            <td><span class="badge ${r.estado==='Completada'?'green':r.estado==='Pendiente'?'amber':'red'}">${esc(r.estado)}</span></td>
        </tr>`).join('');
    }catch(e){tbody.innerHTML='<tr><td colspan="11" class="td-empty">Error al cargar</td></tr>';}
}

/* ── NUEVA VENTA (vendedor) ──────────────── */
async function abrirModalNuevaVenta(){
    showStatus('nv-status','','');
    $('nv-cantidad').value=1;
    // Cargar productos activos
    try{
        const d=await(await api('/api/productos')).json();
        const prods=d.ok?d.data:[];
        $('nv-producto').innerHTML='<option value="">— Selecciona producto —</option>'+prods.map(p=>`<option value="${p.id}">${esc(p.nombre)} — ${fmt(p.precio)}</option>`).join('');
    }catch(e){$('nv-producto').innerHTML='<option value="">Error</option>';}
    // Cargar clientes
    try{
        const d=await(await api('/api/ventas/clientes')).json();
        const cls=d.ok?d.data:[];
        $('nv-cliente').innerHTML='<option value="">Sin cliente</option>'+cls.map(c=>`<option value="${c.id}">${esc(c.nombre)}</option>`).join('');
    }catch(e){$('nv-cliente').innerHTML='<option value="">Sin cliente</option>';}
    // Pre-seleccionar sede del vendedor si tiene una
    if(CU.id_sede){$('nv-sede').value=CU.id_sede;}
    $('modal-nueva-venta').classList.add('open');
}

async function registrarVenta(){
    if(!lock())return;
    const id_producto=$('nv-producto').value,id_sede=$('nv-sede').value,cantidad=$('nv-cantidad').value;
    const id_cliente=$('nv-cliente').value||null;
    if(!id_producto||!id_sede){showStatus('nv-status','Selecciona producto y sede','error');unlock();return;}
    try{
        const d=await(await api('/api/ventas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id_producto:+id_producto,id_vendedor:CU.id,id_sede:+id_sede,id_cliente:id_cliente?+id_cliente:null,cantidad:+cantidad})})).json();
        if(!d.ok){showStatus('nv-status',d.error,'error');unlock();return;}
        showStatus('nv-status','✓ '+d.mensaje,'success');
        setTimeout(()=>{$('modal-nueva-venta').classList.remove('open');cargarVentas();unlock();},800);
    }catch(e){showStatus('nv-status','Error de conexión','error');unlock();}
}

/* ═══════════════════════════════════════════════
   PRODUCTOS
═══════════════════════════════════════════════ */
async function cargarProductosAdmin(){
    const tbody=$('tbody-prods'),badge=$('badge-prods');
    tbody.innerHTML='<tr><td colspan="9" class="td-empty">Cargando...</td></tr>';
    try{
        const search=($('search-prods')||{}).value||'';
        const d=await(await api(`/api/productos/admin${search?'?search='+encodeURIComponent(search):''}`)).json();
        const p=d.ok?d.data:[];
        badge.textContent=p.length+' productos';
        if(!p.length){tbody.innerHTML='<tr><td colspan="9" class="td-empty">No hay productos</td></tr>';return;}
        const showActions=esAdmin();
        tbody.innerHTML=p.map(r=>{
            cacheSet('prod',r.id,r);
            return `<tr style="${r.estado==='Suspendido'?'opacity:.55':''}">
            <td><strong>${esc(r.nombre)}</strong></td><td><code style="font-size:11px;background:#f3f4f6;padding:2px 6px;border-radius:4px">${esc(r.referencia)}</code></td>
            <td>${esc(r.marca||'—')}</td><td>${esc(r.almacenamiento||'—')}</td><td>${esc(r.ram||'—')}</td>
            <td><strong>${fmt(r.precio)}</strong></td><td>${r.stock_total??0}</td>
            <td><span class="badge ${r.estado==='Activo'?'green':'amber'}">${esc(r.estado)}</span></td>
            ${showActions?`<td><div class="act-btns">
                <button title="Editar" onclick="editarProducto(${r.id})">✏️</button>
                <button title="${r.estado==='Activo'?'Suspender':'Activar'}" onclick="suspenderProducto(${r.id})">⏸️</button>
                <button title="Eliminar" class="danger" onclick="eliminarProducto(${r.id})">🗑️</button>
            </div></td>`:''}
        </tr>`;}).join('');
    }catch(e){tbody.innerHTML='<tr><td colspan="9" class="td-empty">Error</td></tr>';}
}

function abrirModalProducto(){
    ['mp-id','mp-nombre','mp-ref','mp-marca','mp-modelo','mp-precio','mp-almac','mp-ram','mp-bat','mp-pant','mp-color','mp-proc','mp-so','mp-cam','mp-gar','mp-desc'].forEach(id=>{const e=$(id);if(e)e.value='';});
    $('mp-gar').value='1 año';$('mp-stock').value=0;$('mp-admin-title').textContent='Nuevo producto';
    // Cargar sedes en el select de stock
    cargarSedesEnModal();
    showStatus('mp-admin-status','','');$('modal-producto-admin').classList.add('open');
}
async function cargarSedesEnModal(){
    try{
        const d=await(await api('/api/sedes/lista')).json();
        const sel=$('mp-sede');
        sel.innerHTML='<option value="">— Sin asignar —</option>'+(d.ok?d.data:[]).map(s=>`<option value="${s.id}">${esc(s.nombre)} — ${esc(s.ciudad)}</option>`).join('');
    }catch(e){}
}
function editarProducto(id){
    const p=cacheGet('prod',id);if(!p)return;
    $('mp-id').value=p.id;$('mp-nombre').value=p.nombre||'';$('mp-ref').value=p.referencia||'';
    $('mp-marca').value=p.marca||'';$('mp-modelo').value=p.modelo||'';$('mp-precio').value=p.precio||0;
    $('mp-almac').value=p.almacenamiento||'';$('mp-ram').value=p.ram||'';$('mp-bat').value=p.bateria||'';
    $('mp-pant').value=p.pantalla||'';$('mp-color').value=p.color||'';$('mp-proc').value=p.procesador||'';
    $('mp-so').value=p.sistema_op||'';$('mp-cam').value=p.camara_principal||'';$('mp-gar').value=p.garantia||'1 año';
    $('mp-desc').value=p.descripcion||'';$('mp-stock').value=0;$('mp-admin-title').textContent='Editar producto';
    cargarSedesEnModal();
    showStatus('mp-admin-status','','');$('modal-producto-admin').classList.add('open');
}
async function guardarProducto(){
    if(!lock())return;
    const id=$('mp-id').value;
    const body={nombre:$('mp-nombre').value.trim(),referencia:$('mp-ref').value.trim(),marca:$('mp-marca').value.trim(),modelo:$('mp-modelo').value.trim(),precio:$('mp-precio').value,almacenamiento:$('mp-almac').value.trim(),ram:$('mp-ram').value.trim(),bateria:$('mp-bat').value.trim(),pantalla:$('mp-pant').value.trim(),color:$('mp-color').value.trim(),procesador:$('mp-proc').value.trim(),sistema_op:$('mp-so').value.trim(),camara_principal:$('mp-cam').value.trim(),garantia:$('mp-gar').value.trim(),descripcion:$('mp-desc').value.trim(),
        stock_inicial:$('mp-stock').value||0,id_sede:$('mp-sede').value||null};
    if(!body.nombre||!body.referencia){showStatus('mp-admin-status','Nombre y referencia obligatorios','error');unlock();return;}
    const precio=parseFloat(body.precio);
    if(isNaN(precio)||precio<0){showStatus('mp-admin-status','El precio debe ser un número mayor o igual a 0','error');unlock();return;}
    try{
        const url=id?`/api/productos/${id}`:'/api/productos';
        const d=await(await api(url,{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
        if(!d.ok){showStatus('mp-admin-status',d.error,'error');unlock();return;}
        // Si es edición y se indicó sede+stock, actualizar stock por separado
        if(id&&body.id_sede&&parseInt(body.stock_inicial)>=0){
            await api(`/api/productos/${id}/stock`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id_sede:body.id_sede,cantidad:parseInt(body.stock_inicial)||0})}).catch(()=>{});
        }
        showStatus('mp-admin-status','✓ '+d.mensaje,'success');
        setTimeout(()=>{$('modal-producto-admin').classList.remove('open');cargarProductosAdmin();unlock();},800);
    }catch(e){showStatus('mp-admin-status','Error de conexión','error');unlock();}
}
async function suspenderProducto(id){try{const d=await(await api(`/api/productos/${id}/suspender`,{method:'PATCH'})).json();if(d.ok)cargarProductosAdmin();}catch(e){}}
async function eliminarProducto(id){if(!confirm('¿Eliminar este producto?'))return;try{await api(`/api/productos/${id}`,{method:'DELETE'});cargarProductosAdmin();}catch(e){}}

/* ═══════════════════════════════════════════════
   EMPLEADOS (admin only)
═══════════════════════════════════════════════ */
async function cargarEmpleados(){
    const c=$('empleados-container');c.innerHTML='<div class="td-empty" style="padding:40px">Cargando...</div>';
    try{
        const search=($('search-emps')||{}).value||'';
        const d=await(await api(`/api/empleados${search?'?search='+encodeURIComponent(search):''}`)).json();
        const emps=d.ok?d.data:[];
        if(!emps.length){c.innerHTML='<div class="td-empty" style="padding:40px">No hay empleados</div>';return;}
        c.innerHTML=emps.map(e=>{
            cacheSet('emp',e.id,e);
            return `
            <div class="emp-card" id="emp-card-${e.id}">
                <div class="emp-card-header" onclick="toggleEmp(${e.id})">
                    <div class="emp-basic">
                        <div class="emp-av">${(e.nombre||'?').charAt(0).toUpperCase()}</div>
                        <div class="emp-name-col"><strong>${esc(e.nombre)}</strong><small>CC: ${esc(e.documento||'N/A')} · ${esc(e.email)}</small></div>
                    </div>
                    <div class="emp-badges">
                        <span class="badge ${e.rol==='administrador'?'red':'blue'}">${esc(e.rol)}</span>
                        <span class="badge ${e.estado==='Activo'?'green':'amber'}">${esc(e.estado)}</span>
                        <span class="badge gray">${esc(e.sede||'Sin sede')}</span>
                    </div>
                    <div class="emp-actions" onclick="event.stopPropagation()">
                        <button title="Editar" onclick="editarEmpleado(${e.id})">✏️</button>
                        <button title="${e.estado==='Activo'?'Suspender':'Activar'}" onclick="suspenderEmpleado(${e.id})">⏸️</button>
                        <button title="Eliminar" class="danger" onclick="eliminarEmpleado(${e.id})">🗑️</button>
                    </div>
                </div>
                <div class="emp-subtabs" id="emp-sub-${e.id}">
                    <div class="emp-tab-bar">
                        <button class="emp-tab-btn active" onclick="cargarSubTab(${e.id},'personales',this)">Personales</button>
                        <button class="emp-tab-btn" onclick="cargarSubTab(${e.id},'academicos',this)">Académicos</button>
                        <button class="emp-tab-btn" onclick="cargarSubTab(${e.id},'laborales',this)">Laborales</button>
                        <button class="emp-tab-btn" onclick="cargarSubTab(${e.id},'contacto',this)">Contacto</button>
                        <button class="emp-tab-btn" onclick="cargarSubTab(${e.id},'familiares',this)">Familiares</button>
                    </div>
                    <div class="emp-tab-content" id="emp-content-${e.id}"><div class="td-empty">Selecciona una pestaña</div></div>
                </div>
            </div>`;}).join('');
    }catch(e){c.innerHTML='<div class="td-empty" style="padding:40px">Error</div>';}
}
function toggleEmp(id){const p=$('emp-sub-'+id);p.classList.toggle('open');if(p.classList.contains('open'))cargarSubTab(id,'personales',p.querySelector('.emp-tab-btn'));}

async function cargarSubTab(empId,tipo,btn){
    const card=$('emp-card-'+empId);card.querySelectorAll('.emp-tab-btn').forEach(b=>b.classList.remove('active'));if(btn)btn.classList.add('active');
    const content=$('emp-content-'+empId);content.innerHTML='<div class="td-empty">Cargando...</div>';
    try{const d=await(await api(`/api/empleados/${empId}/${tipo}`)).json();content.innerHTML=renderSubTabla(empId,tipo,d.ok?d.data:[]);}catch(e){content.innerHTML='<div class="td-empty">Error</div>';}
}
function renderSubTabla(empId,tipo,rows){
    const configs={personales:{cols:['Sexo','Estado civil','F. Nacimiento','Tipo RH'],fields:['sexo','estado_civil','f_nacimiento','tipo_rh']},academicos:{cols:['Institución','Nivel','F. Inicio','F. Fin','Estado'],fields:['institucion','nivel','f_inicio','f_fin','estado']},laborales:{cols:['Empresa anterior','Cargo','Funciones','F. Inicio','F. Fin','Referencia'],fields:['empresa_anterior','cargo','funciones','f_inicio','f_fin','referencia']},contacto:{cols:['Tel. 1','Tel. 2','Correo','Dirección','Ciudad'],fields:['tel1','tel2','correo','direccion','ciudad']},familiares:{cols:['Nombre','Parentesco','Teléfono'],fields:['nombre','parentesco','telefono']}};
    const cfg=configs[tipo];if(!cfg)return'';
    let html=`<div style="margin-bottom:10px;text-align:right"><button class="btn-primary" onclick="abrirSubdataModal(${empId},'${tipo}',null)" style="height:32px;font-size:12px;padding:0 12px">+ Agregar</button></div>`;
    if(!rows.length) return html+`<div class="td-empty">Sin registros</div>`;
    html+=`<table class="data-table"><thead><tr>${cfg.cols.map(c=>`<th>${c}</th>`).join('')}<th>Acciones</th></tr></thead><tbody>`;
    rows.forEach(r=>{cacheSet('sub_'+tipo,r.id,r);html+='<tr>';cfg.fields.forEach(f=>{let v=r[f]??'—';if(typeof v==='string'&&v.match(/^\d{4}-\d{2}-\d{2}/))v=v.substring(0,10);html+=`<td>${esc(v)}</td>`;});html+=`<td><div class="act-btns"><button title="Editar" onclick="abrirSubdataModal(${empId},'${tipo}',${r.id})">✏️</button><button title="Eliminar" class="danger" onclick="eliminarSubdata('${tipo}',${r.id},${empId})">🗑️</button></div></td></tr>`;});
    return html+'</tbody></table>';
}
function abrirSubdataModal(empId,tipo,rid){
    const existente=rid?cacheGet('sub_'+tipo,rid):null;
    _subdataCtx={empId,tipo,id:existente?existente.id:null};
    $('msd-title').textContent=(existente?'Editar':'Agregar')+' — '+tipo.charAt(0).toUpperCase()+tipo.slice(1);
    const configs={personales:[{n:'sexo',l:'Sexo',t:'select',opts:['Masculino','Femenino','Otro']},{n:'estado_civil',l:'Estado civil'},{n:'f_nacimiento',l:'Fecha nacimiento',t:'date'},{n:'tipo_rh',l:'Tipo RH'}],academicos:[{n:'institucion',l:'Institución'},{n:'nivel',l:'Nivel educativo'},{n:'f_inicio',l:'Fecha inicio',t:'date'},{n:'f_fin',l:'Fecha fin',t:'date'},{n:'estado',l:'Estado',t:'select',opts:['Finalizado','En curso','Suspendido']}],laborales:[{n:'empresa_anterior',l:'Empresa'},{n:'cargo',l:'Cargo'},{n:'funciones',l:'Funciones'},{n:'f_inicio',l:'Fecha inicio',t:'date'},{n:'f_fin',l:'Fecha fin',t:'date'},{n:'referencia',l:'Referencia'}],contacto:[{n:'tel1',l:'Teléfono 1'},{n:'tel2',l:'Teléfono 2'},{n:'correo',l:'Correo'},{n:'direccion',l:'Dirección'},{n:'ciudad',l:'Ciudad'}],familiares:[{n:'nombre',l:'Nombre'},{n:'parentesco',l:'Parentesco'},{n:'telefono',l:'Teléfono'}]};
    const fields=configs[tipo]||[];
    $('msd-body').innerHTML=fields.map(f=>{let v=existente?existente[f.n]||'':'';if(typeof v==='string'&&v.match(/^\d{4}-\d{2}-\d{2}/))v=v.substring(0,10);if(f.t==='select')return`<div class="modal-field"><label>${f.l}</label><select id="sd-${f.n}">${f.opts.map(o=>`<option value="${o}"${v===o?' selected':''}>${o}</option>`).join('')}</select></div>`;if(f.t==='date')return`<div class="modal-field"><label>${f.l}</label><input type="date" id="sd-${f.n}" value="${esc(v)}"/></div>`;return`<div class="modal-field"><label>${f.l}</label><input type="text" id="sd-${f.n}" value="${esc(v)}"/></div>`;}).join('');
    $('modal-subdata').classList.add('open');
}
async function guardarSubdata(){
    const {empId,tipo,id}=_subdataCtx;
    const configs={personales:['sexo','estado_civil','f_nacimiento','tipo_rh'],academicos:['institucion','nivel','f_inicio','f_fin','estado'],laborales:['empresa_anterior','cargo','funciones','f_inicio','f_fin','referencia'],contacto:['tel1','tel2','correo','direccion','ciudad'],familiares:['nombre','parentesco','telefono']};
    const body={};(configs[tipo]||[]).forEach(f=>{const e=$('sd-'+f);body[f]=e?e.value.trim()||null:null;});
    try{const url=id?`/api/empleados/${tipo}/${id}`:`/api/empleados/${empId}/${tipo}`;const d=await(await api(url,{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();if(d.ok){$('modal-subdata').classList.remove('open');cargarSubTab(empId,tipo,null);}}catch(e){}
}
async function eliminarSubdata(tipo,rid,empId){if(!confirm('¿Eliminar este registro?'))return;try{await api(`/api/empleados/${tipo}/${rid}`,{method:'DELETE'});cargarSubTab(empId,tipo,null);}catch(e){}}

function abrirModalEmpleado(){['me-id','me-nombre','me-doc','me-email','me-tel','me-pass'].forEach(id=>{const e=$(id);if(e)e.value='';});$('me-rol').value='vendedor';$('me-title').textContent='Nuevo empleado';showStatus('me-status','','');$('modal-empleado').classList.add('open');}
function editarEmpleado(id){const e=cacheGet('emp',id);if(!e)return;$('me-id').value=e.id;$('me-nombre').value=e.nombre||'';$('me-doc').value=e.documento||'';$('me-email').value=e.email||'';$('me-tel').value=e.telefono||'';$('me-pass').value='';$('me-rol').value=e.rol||'vendedor';$('me-title').textContent='Editar empleado';showStatus('me-status','','');$('modal-empleado').classList.add('open');}
async function guardarEmpleado(){
    const id=$('me-id').value;
    const body={nombre:$('me-nombre').value.trim(),email:$('me-email').value.trim(),password:$('me-pass').value,rol:$('me-rol').value,documento:$('me-doc').value.trim(),telefono:$('me-tel').value.trim()};
    if(!body.nombre||!body.email){showStatus('me-status','Nombre y correo obligatorios','error');return;}
    if(!validarEmail(body.email)){showStatus('me-status','Formato de correo inválido','error');return;}
    if(!id&&(!body.password||body.password.length<4)){showStatus('me-status','Contraseña mínimo 4 caracteres','error');return;}
    try{const url=id?`/api/empleados/${id}`:'/api/empleados';if(id)body.estado='Activo';
        const d=await(await api(url,{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
        if(!d.ok){showStatus('me-status',d.error,'error');return;}showStatus('me-status','✓ '+d.mensaje,'success');
        setTimeout(()=>{$('modal-empleado').classList.remove('open');cargarEmpleados();},800);
    }catch(e){showStatus('me-status','Error','error');}
}
async function suspenderEmpleado(id){try{const d=await(await api(`/api/empleados/${id}/suspender`,{method:'PATCH'})).json();if(d.ok)cargarEmpleados();}catch(e){}}
async function eliminarEmpleado(id){if(!confirm('¿Eliminar este empleado?'))return;try{await api(`/api/empleados/${id}`,{method:'DELETE'});cargarEmpleados();}catch(e){}}

/* ═══════════════════════════════════════════════
   SEDES (admin only)
═══════════════════════════════════════════════ */
async function cargarSedes(){
    const c=$('sedes-container');c.innerHTML='<div class="td-empty" style="padding:40px">Cargando...</div>';
    try{
        const search=($('search-sedes')||{}).value||'';
        const d=await(await api(`/api/sedes${search?'?search='+encodeURIComponent(search):''}`)).json();
        const sedes=d.ok?d.data:[];
        if(!sedes.length){c.innerHTML='<div class="td-empty" style="padding:40px">No hay sedes</div>';return;}
        c.innerHTML=sedes.map(s=>`
            <div class="sede-card">
                <div class="sede-card-header" onclick="toggleSede(${s.id})">
                    <div class="sede-info-wrap"><div class="sede-num">${s.id}</div><div><div class="sede-nombre">${esc(s.nombre)}</div><div class="sede-meta"><span>📍 ${esc(s.ciudad)}</span><span>📞 ${esc(s.telefono||'N/A')}</span><span>🕐 ${esc(s.horario||'N/A')}</span></div></div></div>
                    <div class="sede-badge-wrap">
                        <span class="badge ${s.estado==='Activa'?'green':'red'}">${esc(s.estado)}</span>
                        <span class="badge blue">${s.total_empleados} empleado${s.total_empleados!==1?'s':''}</span>
                        <svg class="sede-chevron" id="chev-${s.id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px;height:18px;transition:transform .25s"><polyline points="6 9 12 15 18 9"/></svg>
                    </div>
                </div>
                <div class="sede-empleados" id="semp-${s.id}">
                    <div style="display:flex;gap:10px;margin-bottom:12px;align-items:center">
                        <input type="text" placeholder="Buscar en esta sede..." oninput="cargarEmpsSede(${s.id},this.value)" style="flex:1;height:34px;padding:0 12px;background:var(--bg);border:1.5px solid var(--border);border-radius:8px;font-size:13px;outline:none"/>
                        <button class="btn-primary" style="height:34px;font-size:12px;padding:0 12px" onclick="abrirModalAsignar(${s.id})">+ Asignar empleado</button>
                    </div>
                    <div id="semp-table-${s.id}"><div class="td-empty">Cargando...</div></div>
                </div>
            </div>`).join('');
    }catch(e){c.innerHTML='<div class="td-empty" style="padding:40px">Error</div>';}
}
function toggleSede(id){const p=$('semp-'+id),ch=$('chev-'+id);const open=p.classList.contains('open');p.classList.toggle('open',!open);if(ch)ch.style.transform=!open?'rotate(180deg)':'';if(!open)cargarEmpsSede(id);}
async function cargarEmpsSede(id,search=''){
    const c=$('semp-table-'+id);c.innerHTML='<div class="td-empty">Cargando...</div>';
    try{const d=await(await api(`/api/sedes/${id}/empleados${search?'?search='+encodeURIComponent(search):''}`)).json();const emps=d.ok?d.data:[];
        if(!emps.length){c.innerHTML='<div class="td-empty">No hay empleados</div>';return;}
        c.innerHTML=`<table class="data-table"><thead><tr><th>Nombre</th><th>Documento</th><th>Rol</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${emps.map(e=>`<tr><td><strong>${esc(e.nombre)}</strong></td><td>${esc(e.documento||'—')}</td><td><span class="badge ${e.rol==='administrador'?'red':'blue'}">${esc(e.rol)}</span></td><td><span class="badge ${e.estado==='Activo'?'green':'amber'}">${esc(e.estado)}</span></td><td><button class="btn-ghost" style="height:28px;font-size:11px" onclick="desasignarEmp(${id},${e.id})">Remover</button></td></tr>`).join('')}</tbody></table>`;
    }catch(e){c.innerHTML='<div class="td-empty">Error</div>';}
}
async function abrirModalAsignar(idSede){
    _subdataCtx.sedeId=idSede;$('ma-title').textContent='Asignar empleado a sede';showStatus('ma-status','','');
    const sel=$('ma-empleado');sel.innerHTML='<option value="">Cargando...</option>';
    try{const d=await(await api('/api/empleados/sin-sede')).json();const emps=d.ok?d.data:[];
        sel.innerHTML=!emps.length?'<option value="">No hay empleados sin sede</option>':'<option value="">— Selecciona —</option>'+emps.map(e=>`<option value="${e.id}">${esc(e.nombre)} (${esc(e.documento||'N/A')}) — ${esc(e.rol)}</option>`).join('');
    }catch(e){sel.innerHTML='<option value="">Error</option>';}
    $('modal-asignar').classList.add('open');
}
async function asignarEmpleadoASede(){
    const id_empleado=$('ma-empleado').value;if(!id_empleado){showStatus('ma-status','Selecciona un empleado','error');return;}
    try{const d=await(await api(`/api/sedes/${_subdataCtx.sedeId}/asignar`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id_empleado})})).json();
        if(!d.ok){showStatus('ma-status',d.error,'error');return;}showStatus('ma-status','✓ Empleado asignado','success');setTimeout(()=>{$('modal-asignar').classList.remove('open');cargarSedes();},800);
    }catch(e){showStatus('ma-status','Error','error');}
}
async function desasignarEmp(idSede,idEmp){if(!confirm('¿Remover de la sede?'))return;try{await api(`/api/sedes/${idSede}/desasignar`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id_empleado:idEmp})});cargarSedes();}catch(e){}}

/* ═══════════════════════════════════════════════
   INFORMES (admin only) — Bar chart
═══════════════════════════════════════════════ */
async function cargarInformes(){
    const cc=$('chart-container'),tb=$('tbody-informes'),resumen=$('inf-resumen');
    cc.innerHTML='<div class="td-empty" style="padding:40px">Cargando...</div>';
    try{
        const agrupacion=$('inf-agrupacion').value||'mensual';
        const id_vendedor=$('inf-vendedor').value||'';
        let url=`/api/informes/ventas?agrupacion=${agrupacion}`;
        if(id_vendedor)url+=`&id_vendedor=${id_vendedor}`;
        const d=await(await api(url)).json();
        const data=d.ok?d.data:[];
        if(!data.length){
            cc.innerHTML='<div class="td-empty" style="padding:60px">No hay datos para este período</div>';
            tb.innerHTML='<tr><td colspan="3" class="td-empty">—</td></tr>';
            resumen.textContent='';return;
        }
        // Resumen
        const totalVentas=data.reduce((a,r)=>a+r.total_ventas,0);
        const totalDinero=data.reduce((a,r)=>a+(r.total_dinero||0),0);
        resumen.textContent=`${totalVentas} ventas · ${fmt(totalDinero)} total`;

        // Bar chart
        const maxVal=Math.max(...data.map(r=>r.total_dinero||0));
        cc.innerHTML=`<div class="bar-chart">${data.map(r=>{
            const pct=maxVal>0?((r.total_dinero||0)/maxVal*100):0;
            return `<div class="bar-col">
                <div class="bar-value">${fmt(r.total_dinero||0)}</div>
                <div class="bar-track"><div class="bar-fill" style="height:${Math.max(pct,2)}%"></div></div>
                <div class="bar-label">${esc(r.label)}</div>
                <div class="bar-count">${r.total_ventas} venta${r.total_ventas!==1?'s':''}</div>
            </div>`;
        }).join('')}</div>`;

        // Table
        tb.innerHTML=data.map(r=>`<tr><td>${esc(r.label)}</td><td>${r.total_ventas}</td><td><strong>${fmt(r.total_dinero||0)}</strong></td></tr>`).join('');
    }catch(e){cc.innerHTML='<div class="td-empty" style="padding:40px">Error al cargar</div>';}
}

/* ═══════════════════════════════════════════════
   CLIENTE — CATÁLOGO
═══════════════════════════════════════════════ */
async function cargarPantallaCliente(){
    $('cl-av').textContent=(CU.nombre||'C').charAt(0).toUpperCase();$('cl-name').textContent=CU.nombre;
    $('cl-hero-sub').textContent=`Hola, ${CU.nombre}. Explora nuestra selección de dispositivos.`;
    showScreen('cliente-screen');await cargarCatalogo();await cargarFiltrosMarca();
}
async function cargarFiltrosMarca(){
    try{const d=await(await api('/api/productos/marcas')).json();
        $('filtros-marca').innerHTML='<button class="marca-btn active" onclick="filtrarMarca(\'\',this)">Todas</button>'+(d.ok?d.data:[]).map(m=>`<button class="marca-btn" onclick="filtrarMarca('${esc(m)}',this)">${esc(m)}</button>`).join('');
    }catch(e){}
}
function filtrarMarca(m,btn){marcaActiva=m;document.querySelectorAll('.marca-btn').forEach(b=>b.classList.remove('active'));btn.classList.add('active');cargarCatalogo();}
async function cargarCatalogo(){
    const g=$('catalogo-grid');g.innerHTML='<div class="td-empty" style="padding:60px;grid-column:1/-1">Cargando...</div>';
    try{
        const search=($('search-catalogo')||{}).value||'';
        let url='/api/productos?';if(search)url+=`search=${encodeURIComponent(search)}&`;if(marcaActiva)url+=`marca=${encodeURIComponent(marcaActiva)}`;
        const d=await(await api(url)).json();const prods=d.ok?d.data:[];
        if(!prods.length){g.innerHTML='<div class="td-empty" style="padding:60px;grid-column:1/-1">No se encontraron dispositivos</div>';return;}
        g.innerHTML=prods.map(p=>{
            cacheSet('cat',p.id,p);
            return `
            <div class="prod-card" onclick="verDetalleProd(${p.id})">
                <div class="prod-card-img"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" style="width:60px;height:60px;color:#ced4da"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg><span class="prod-marca-tag">${esc(p.marca)}</span></div>
                <div class="prod-card-body">
                    <div class="prod-card-nombre">${esc(p.nombre)}</div>
                    <div class="prod-card-specs">${p.almacenamiento?`<span class="prod-spec-pill">💾 ${esc(p.almacenamiento)}</span>`:''}${p.ram?`<span class="prod-spec-pill">⚡ ${esc(p.ram)} RAM</span>`:''}${p.bateria?`<span class="prod-spec-pill">🔋 ${esc(p.bateria)}</span>`:''}</div>
                    <div class="prod-card-footer"><span class="prod-precio">${fmt(p.precio)}</span><span class="prod-stock ${(p.stock_total||0)<5&&(p.stock_total||0)>0?'bajo':(p.stock_total||0)===0?'agotado':''}">${(p.stock_total||0)===0?'Agotado':(p.stock_total||0)<5?'Últimas unidades':'Disponible'}</span></div>
                </div>
            </div>`;}).join('');
    }catch(e){g.innerHTML='<div class="td-empty" style="padding:60px;grid-column:1/-1">Error</div>';}
}
function verDetalleProd(id){
    const p=cacheGet('cat',id);if(!p)return;
    $('mpc-titulo').textContent=p.nombre;$('mpc-precio').textContent=fmt(p.precio);
    const s=$('mpc-stock');
    if(p.stock_total===0){s.textContent='Agotado';s.className='mp-stock';}
    else if(p.stock_total<5){s.textContent=`Últimas ${p.stock_total} unidades`;s.className='mp-stock';}
    else{s.textContent='Disponible';s.className='mp-stock disponible';}
    const specs=[{l:'Marca',v:p.marca},{l:'Modelo',v:p.modelo},{l:'Almacenamiento',v:p.almacenamiento},{l:'RAM',v:p.ram},{l:'Pantalla',v:p.pantalla},{l:'Cámara',v:p.camara_principal},{l:'Batería',v:p.bateria},{l:'Procesador',v:p.procesador},{l:'Sistema op.',v:p.sistema_op},{l:'Color',v:p.color},{l:'Garantía',v:p.garantia}];
    $('mpc-specs').innerHTML=(p.descripcion?`<div class="mp-desc" style="grid-column:1/-1">${esc(p.descripcion)}</div>`:'')+specs.filter(s=>s.v).map(s=>`<div class="mp-spec-item"><div class="mp-spec-label">${esc(s.l)}</div><div class="mp-spec-value">${esc(s.v)}</div></div>`).join('');
    $('modal-producto-cli').classList.add('open');
}
