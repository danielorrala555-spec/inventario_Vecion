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
        .select('id, tipo')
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
