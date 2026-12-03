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