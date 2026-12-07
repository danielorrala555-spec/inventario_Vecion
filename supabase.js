const SUPABASE_URL = "https://mtxfbuxveyshvgzsbkkm.supabase.co";

const SUPABASE_KEY = "sb_publishable_8jNVXxQxjuxZP3mMcyfYew_GiaLQRd1";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Cliente de Supabase inicializado");
// ==========================================
// GESTIÓN DE NEGOCIOS Y CATEGORÍAS
// ==========================================

const TIPO_PRINCIPAL = 'principal';
const TIPO_SECUNDARIO = 'secundario';

// Obtener negocio mediante su tipo
async function obtenerNegocioPorTipo(tipo) {
    const { data, error } = await supabaseClient
        .from('negocios')
        .select('id, tipo, stock_minimo_general')
        .eq('tipo', tipo)
        .single();

    if (error) throw error;

    return data;
}

// Consultar categorías de un negocio
async function obtenerCategorias(negocioId) {
    const { data, error } = await supabaseClient
        .from('categorias')
        .select('*')
        .eq('negocio_id', negocioId)
        .order('nombre', { ascending: true });

    if (error) throw error;

    return data;
}

// Crear categoría
async function crearCategoria(negocioId, nombre) {
    const { data, error } = await supabaseClient
        .from('categorias')
        .insert({
            negocio_id: negocioId,
            nombre: nombre.trim()
        })
        .select()
        .single();

    if (error) throw error;

    return data;
}

// Editar categoría
async function editarCategoria(negocioId, categoriaId, nombre) {
    const { data, error } = await supabaseClient
        .from('categorias')
        .update({ nombre: nombre.trim() })
        .eq('id', categoriaId)
        .eq('negocio_id', negocioId)
        .select()
        .single();

    if (error) throw error;

    return data;
}

// Eliminar categoría
async function eliminarCategoria(negocioId, categoriaId) {
    const { error } = await supabaseClient
        .from('categorias')
        .delete()
        .eq('id', categoriaId)
        .eq('negocio_id', negocioId)
        .select('id')
        .single();

    if (error) throw error;
}

// Consulta de gestión paginada, autorizada por la RPC existente.
async function obtenerProductosGestion(negocioId) {
    const rows = [];
    const size = 200;
    for (let offset = 0; ; offset += size) {
        const { data, error } = await supabaseClient
            .rpc('consultar_productos_gestion', { p_negocio_id: negocioId })
            .eq('negocio_id', negocioId)
            .order('id', { ascending: true })
            .range(offset, offset + size - 1);
        if (error) throw error;
        if (!Array.isArray(data)) throw new Error('Respuesta de productos inválida');
        rows.push(...data);
        if (data.length < size) return rows;
    }
}

// Registro mediante la función segura de la base de datos.
async function registrarProductoGestion(args) {
    const { data, error } = await supabaseClient.rpc('registrar_producto', args);
    if (error) throw error;
    if (!data) throw new Error('No se confirmó el identificador del producto');
    return data;
}
// ==========================================
// CONFIGURACIÓN DE CÓDIGOS DE PRODUCTOS
// ==========================================

async function obtenerConfiguracionCodigo(negocioId) {
    const { data, error } = await supabaseClient
        .from('configuracion')
        .select('generar_codigo_automatico')
        .eq('negocio_id', negocioId)
        .single();

    if (error) throw error;

    return data.generar_codigo_automatico;
}
async function configurarCodigoAutomatico(negocioId, activar) {
    if (!negocioId || typeof activar !== 'boolean') {
        throw new Error('Parámetros de configuración inválidos.');
    }

    const { data, error } = await supabaseClient.rpc(
        'configurar_codigo_automatico',
        {
            p_negocio_id: negocioId,
            p_activar: activar
        }
    );

    if (error) throw error;

    return data;
}

// Edición mediante la RPC segura; conserva los detalles de error de Supabase.
async function editarProductoGestion(args) {
    const { data, error } = await supabaseClient.rpc('editar_producto', args);
    if (error) throw error;
    if (!(typeof data === 'number' && Number.isSafeInteger(data) && data >= 2) &&
        !(typeof data === 'string' && /^[0-9]+$/.test(data) && BigInt(data) >= 2n)) {
        throw new Error('No se confirmó la versión resultante del producto');
    }
    return data;
}

async function actualizarStockMinimoGeneral(negocioId, minimo) {
    if (!negocioId || !Number.isInteger(minimo) || minimo < 0 || minimo > 2147483647)
        throw new Error('Stock mínimo inválido');
    const {data, error} = await supabaseClient.rpc('actualizar_stock_minimo_general', {
        p_negocio_id: negocioId, p_stock_minimo: minimo
    });
    if (error) throw error;
    if (data !== minimo) throw new Error('Respuesta no confirmada');
    return data;
}


// Proveedores: lectura RLS y escritura exclusivamente mediante RPC.
async function obtenerProveedores(negocioId) {
    if (!negocioId) throw new Error('Negocio no disponible');
    const rows = [], size = 200;
    for (let offset = 0; ; offset += size) {
        const {data,error} = await supabaseClient.from('proveedores').select('*')
            .eq('negocio_id',negocioId).order('nombre').order('id').range(offset,offset+size-1);
        if(error) throw error;
        if(!Array.isArray(data)) throw new Error('Respuesta inválida');
        rows.push(...data);
        if(data.length<size) return rows;
    }
}
async function ejecutarProveedorRPC(nombre,args) {
    const {data,error}=await supabaseClient.rpc(nombre,args);
    if(error) throw error;
    if(nombre==='registrar_proveedor' ? typeof data!=='string' || !/^[0-9a-f-]{36}$/i.test(data) : !/^[1-9][0-9]*$/.test(String(data)) || (typeof data==='number'&&!Number.isSafeInteger(data))) throw new Error('Resultado no confirmado');
    return data;
}

// Búsqueda acotada; consultas separadas evitan interpolar texto en filtros OR.
async function buscarProveedoresProducto(negocioId, texto) {
 const q=String(texto).trim(); if(!negocioId||q.length<2)return [];
 const pattern='%'+q.replace(/[\\%_]/g,c=>'\\'+c)+'%';
 const responses=await Promise.all(['nombre','codigo','ruc'].map(col=>supabaseClient.from('proveedores').select('id,nombre,codigo,ruc').eq('negocio_id',negocioId).eq('activo',true).ilike(col,pattern).order('nombre').order('id').limit(10)));
 const unique=new Map(); for(const {data,error} of responses){if(error)throw error;if(!Array.isArray(data))throw new Error('Respuesta inválida');for(const row of data)unique.set(row.id,row);}
 return [...unique.values()].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es')||a.id.localeCompare(b.id)).slice(0,10);
}
async function obtenerProveedorAsociado(negocioId,id){
 const {data,error}=await supabaseClient.from('proveedores').select('id,nombre,activo').eq('negocio_id',negocioId).eq('id',id).maybeSingle();if(error)throw error;return data;
}

const PRODUCT_PHOTO_BUCKET = 'productos-imagenes';
async function subirFotoProducto(path, blob) {
 const {error}=await supabaseClient.storage.from(PRODUCT_PHOTO_BUCKET).upload(path,blob,{contentType:'image/jpeg',upsert:false});
 if(error) throw error;
}
async function urlFotoProducto(negocio,path){
 if(!path)return null;
 if(/^https:\/\//i.test(path))return path;
 if(!path.startsWith(negocio+'/')||!/^[-\da-f]+\/[-\da-f]+\.jpg$/i.test(path))return null;
 try{const {data,error}=await supabaseClient.storage.from(PRODUCT_PHOTO_BUCKET).createSignedUrl(path,3600);return error?null:data.signedUrl;}catch{return null;}
}

// Clientes: lectura RLS y escritura RPC.
async function obtenerClientes(negocioId) {
    if (!negocioId) throw new Error('Negocio no disponible');
    const rows = [], size = 200;
    for (let offset = 0; ; offset += size) {
        const {data,error} = await supabaseClient.from('clientes').select('id,negocio_id,codigo,nombre,identificacion,telefono,correo,direccion,observaciones,activo,version,creado_en')
            .eq('negocio_id',negocioId).order('nombre').order('id').range(offset,offset+size-1);
        if(error) throw error;
        if(!Array.isArray(data)) throw new Error('Respuesta inválida');
        rows.push(...data);
        if(data.length<size) return rows;
    }
}
async function ejecutarClienteRPC(nombre,args) {
    const {data,error}=await supabaseClient.rpc(nombre,args);
    if(error) throw error;
    if(nombre==='registrar_cliente' ? typeof data!=='string' || !/^[0-9a-f-]{36}$/i.test(data) : !/^[1-9][0-9]*$/.test(String(data)) || (typeof data==='number'&&!Number.isSafeInteger(data))) throw new Error('Resultado no confirmado');
    return data;
}

